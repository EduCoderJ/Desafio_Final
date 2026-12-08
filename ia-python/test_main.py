"""Testes locais: nenhuma chamada ao Gemini é realizada."""
import unittest
from unittest.mock import patch

from fastapi.testclient import TestClient
import main


class PedagogicalServiceTests(unittest.TestCase):
    def setUp(self):
        self.token = patch.object(main, "SERVICE_TOKEN", "service-test")
        self.key = patch.object(main, "GEMINI_API_KEY", "")
        self.groq_key = patch.object(main, "GROQ_API_KEY", "")
        self.token.start()
        self.key.start()
        self.groq_key.start()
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
        self.groq_key.stop()

    def test_health_does_not_expose_secrets(self):
        response = self.client.get("/health")
        self.assertEqual(response.status_code, 200)
        self.assertNotIn("service-test", response.text)
        self.assertFalse(response.json()["gemini_ativo"])

    def test_internal_token_required(self):
        self.assertEqual(self.client.post("/ia/dica", json=self.context).status_code, 401)
        self.assertEqual(self.client.post("/ia/diagnostico", json={}).status_code, 401)
        self.assertEqual(self.client.post("/ia/navi", json={"mensagem": "Oi"}).status_code, 401)

    def test_fallback_hint_without_api_key(self):
        response = self.client.post("/ia/dica", json=self.context, headers=self.headers)
        self.assertEqual(response.status_code, 200)
        self.assertFalse(response.json()["ia_usada"])
        self.assertIn("Compare os lados", response.json()["dica"])

    def test_invalid_or_oversized_context_is_rejected(self):
        self.assertEqual(self.client.post("/ia/dica", json={}, headers=self.headers).status_code, 422)
        self.assertEqual(self.client.post("/ia/dica", json={**self.context, "enunciado": "a" * 501}, headers=self.headers).status_code, 422)

    def test_sdk_error_uses_reference_hint(self):
        with patch.object(main, "GEMINI_API_KEY", "fake-test-key"), patch.object(main, "chamar_groq_sync", return_value=None), patch.object(main, "chamar_gemini_sync", return_value=None):
            response = self.client.post("/ia/dica", json=self.context, headers=self.headers)
        self.assertEqual(response.status_code, 200)
        self.assertFalse(response.json()["ia_usada"])

    def test_navi_uses_groq_when_provider_is_configured(self):
        with patch.object(main, "GROQ_API_KEY", "fake-groq-key"), patch.object(main, "chamar_groq_sync", return_value="Vamos observar as partes do problema."):
            response = self.client.post("/ia/navi", headers=self.headers, json={"mensagem": "Como começo?"})
        self.assertEqual(response.status_code, 200)
        self.assertTrue(response.json()["ia_usada"])
        self.assertEqual(response.json()["provedor"], "groq")

    def test_navi_returns_safe_fallback_without_provider_key(self):
        response = self.client.post("/ia/navi", headers=self.headers, json={"mensagem": "Como estudo frações?", "contexto": {"disciplina": "Matemática"}})
        self.assertEqual(response.status_code, 200)
        self.assertFalse(response.json()["ia_usada"])
        self.assertIn("Vamos por partes", response.json()["resposta"])


    def test_groq_disables_reasoning_and_returns_assistant_content(self):
        import sys
        from types import ModuleType, SimpleNamespace

        calls = {}
        class FakeGroq:
            def __init__(self, **kwargs):
                calls["client"] = kwargs
                self.chat = SimpleNamespace(completions=SimpleNamespace(create=self.create))
            def create(self, **kwargs):
                calls["request"] = kwargs
                return SimpleNamespace(choices=[SimpleNamespace(
                    message=SimpleNamespace(content="Vamos observar as quantidades."),
                    finish_reason="stop",
                )])

        module = ModuleType("groq")
        module.Groq = FakeGroq
        with patch.dict(sys.modules, {"groq": module}), patch.object(main, "GROQ_API_KEY", "fake-key"):
            result = main.chamar_groq_sync("Explique com uma pista.")
        self.assertEqual(result, "Vamos observar as quantidades.")
        self.assertFalse(calls["request"]["include_reasoning"])
        self.assertFalse(calls["request"]["stream"])
        self.assertEqual(calls["request"]["reasoning_effort"], "low")

    def test_groq_empty_content_is_not_reported_as_success(self):
        import sys
        from types import ModuleType, SimpleNamespace

        class FakeGroq:
            def __init__(self, **kwargs):
                self.chat = SimpleNamespace(completions=SimpleNamespace(create=lambda **kwargs: SimpleNamespace(
                    choices=[SimpleNamespace(message=SimpleNamespace(content=None), finish_reason="length")]
                )))

        module = ModuleType("groq")
        module.Groq = FakeGroq
        with patch.dict(sys.modules, {"groq": module}), patch.object(main, "GROQ_API_KEY", "fake-key"):
            result = main.chamar_groq_sync("Pergunta")
        self.assertIsNone(result)

    def test_navi_reports_the_provider_that_really_responded(self):
        with patch.object(main, "GROQ_API_KEY", "fake-groq"), \
             patch.object(main, "GEMINI_API_KEY", "fake-gemini"), \
             patch.object(main, "chamar_groq_sync", return_value=None), \
             patch.object(main, "chamar_gemini_sync", return_value="Vamos revisar por partes."):
            response = self.client.post("/ia/navi", headers=self.headers, json={"mensagem": "Como começo?"})
        self.assertEqual(response.status_code, 200)
        self.assertTrue(response.json()["ia_usada"])
        self.assertEqual(response.json()["provedor"], "gemini")
        self.assertEqual(response.json()["modelo"], main.GEMINI_MODEL)

    def test_navi_rejects_bncc_code_not_in_verified_references(self):
        reference = {
            "codigo": "EF02MA06", "etapa": "EF", "texto": "Resolver problemas de adição e subtração.",
            "anos": [2], "componente": "Matemática", "fonte": {"localizador_pdf": "página 300"},
            "origem": "bncc.dev", "url_referencia": "https://bncc.dev/habilidade/EF02MA06",
        }
        with patch.object(main, "GROQ_API_KEY", "fake-groq"), \
             patch.object(main, "chamar_groq_sync", return_value="A habilidade EF02MA99 trata desse conteúdo."):
            response = self.client.post("/ia/navi", headers=self.headers, json={
                "mensagem": "O que é essa habilidade?", "contexto": {"referencias_bncc": [reference]}
            })
        self.assertEqual(response.status_code, 200)
        self.assertFalse(response.json()["ia_usada"])
        self.assertEqual(response.json()["provedor"], "fallback")
        self.assertNotIn("EF02MA99", response.json()["resposta"])
        self.assertIn("confirmar esse código", response.json()["resposta"])

    def test_navi_does_not_treat_local_activity_code_as_verified(self):
        local_reference = {
            "codigo": "EF02MA06", "etapa": "EF", "texto": "Contexto interno da atividade.",
            "anos": [2], "componente": "Matemática", "origem": "atividade_local_nao_verificada",
        }
        with patch.object(main, "GROQ_API_KEY", "fake-groq"), \
             patch.object(main, "chamar_groq_sync", return_value="A habilidade EF02MA06 é a referência oficial para isso."):
            response = self.client.post("/ia/navi", headers=self.headers, json={
                "mensagem": "Qual habilidade estou estudando?", "contexto": {"referencias_bncc": [local_reference]}
            })
        self.assertEqual(response.status_code, 200)
        self.assertFalse(response.json()["ia_usada"])
        self.assertEqual(response.json()["provedor"], "fallback")

    def test_navi_prompt_receives_retrieved_bncc_evidence(self):
        captured = {}
        reference = {
            "codigo": "EF02MA06", "etapa": "EF", "texto": "Resolver problemas de adição e subtração.",
            "anos": [2], "componente": "Matemática", "fonte": {"localizador": "aba Matemática", "localizador_pdf": "página 300"},
            "origem": "bncc.dev", "url_referencia": "https://bncc.dev/habilidade/EF02MA06",
        }
        def fake_groq(prompt):
            captured["prompt"] = prompt
            return "Vamos pensar em uma situação de juntar quantidades."
        with patch.object(main, "GROQ_API_KEY", "fake-groq"), patch.object(main, "chamar_groq_sync", side_effect=fake_groq):
            response = self.client.post("/ia/navi", headers=self.headers, json={
                "mensagem": "O que é EF02MA06?", "contexto": {"ano": 2, "disciplina": "Matemática", "referencias_bncc": [reference]}
            })
        self.assertEqual(response.status_code, 200)
        self.assertIn("EF02MA06", captured["prompt"])
        self.assertIn("Resolver problemas de adição", captured["prompt"])
        self.assertIn("página 300", captured["prompt"])
        self.assertEqual(response.json()["referencias_bncc"][0]["codigo"], "EF02MA06")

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
