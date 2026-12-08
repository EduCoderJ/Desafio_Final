"""Testes locais: nenhuma chamada ao Gemini é realizada."""
import unittest
from unittest.mock import patch

from fastapi.testclient import TestClient
import main


class PedagogicalServiceTests(unittest.TestCase):
    def setUp(self):
        self.token = patch.object(main, "SERVICE_TOKEN", "service-test")
        self.key = patch.object(main, "GEMINI_API_KEY", "")
        self.token.start()
        self.key.start()
        self.client = TestClient(main.app)
        self.headers = {"X-Service-Token": "service-test"}
        self.context = {
            "disciplina": "Matemática",
            "enunciado": "Qual figura tem quatro lados iguais e cantos retos?",
            "resposta_aluno": "Alternativa A",
            "explicacao_base": "Compare os lados e os cantos de cada figura.",
        }

    def tearDown(self):
        self.client.close()
        self.token.stop()
        self.key.stop()

    def test_health_does_not_expose_secrets(self):
        response = self.client.get("/health")
        self.assertEqual(response.status_code, 200)
        self.assertNotIn("service-test", response.text)
        self.assertFalse(response.json()["gemini_ativo"])

    def test_internal_token_required(self):
        self.assertEqual(self.client.post("/ia/dica", json=self.context).status_code, 401)
        self.assertEqual(self.client.post("/ia/diagnostico", json={}).status_code, 401)

    def test_fallback_hint_without_api_key(self):
        response = self.client.post("/ia/dica", json=self.context, headers=self.headers)
        self.assertEqual(response.status_code, 200)
        self.assertFalse(response.json()["ia_usada"])
        self.assertIn("Compare os lados", response.json()["dica"])

    def test_invalid_or_oversized_context_is_rejected(self):
        self.assertEqual(self.client.post("/ia/dica", json={}, headers=self.headers).status_code, 422)
        self.assertEqual(self.client.post("/ia/dica", json={**self.context, "enunciado": "a" * 501}, headers=self.headers).status_code, 422)

    def test_sdk_error_uses_reference_hint(self):
        with patch.object(main, "GEMINI_API_KEY", "fake-test-key"), patch("google.genai.Client", side_effect=TimeoutError):
            response = self.client.post("/ia/dica", json=self.context, headers=self.headers)
        self.assertEqual(response.status_code, 200)
        self.assertFalse(response.json()["ia_usada"])

    def test_diagnostic_counts_real_attempts(self):
        response = self.client.post("/ia/diagnostico", headers=self.headers, json={
            "aluno": {"serie": "2º Ano"},
            "tentativas": [
                {"topicoTitulo": "Figuras", "acertou": False},
                {"topicoTitulo": "Números", "acertou": True},
            ],
        })
        self.assertEqual(response.status_code, 200)
        result = response.json()
        self.assertEqual(result["taxa_acerto"], 50)
        self.assertEqual(result["total_revisoes"], 1)
        self.assertEqual(result["gargalo_principal"], "Figuras")

    def test_empty_diagnostic_does_not_claim_student_mastery(self):
        result = self.client.post("/ia/diagnostico", headers=self.headers, json={}).json()
        self.assertEqual(result["total_tentativas"], 0)
        self.assertIn("Ainda não há tentativas", result["recomendacao_professor"])

    def test_diagnostic_is_limited_to_100_attempts(self):
        response = self.client.post("/ia/diagnostico", headers=self.headers, json={"tentativas": [{}] * 101})
        self.assertEqual(response.status_code, 422)


if __name__ == "__main__":
    unittest.main()
