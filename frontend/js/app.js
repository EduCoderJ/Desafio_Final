document.addEventListener("DOMContentLoaded", () => {
  "use strict";
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

  // Login: chama o endpoint real quando o backend estiver configurado.
  $("#login-form")?.addEventListener("submit", async (event) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const email = String(form.get("email") || "").trim();
    const password = String(form.get("password") || "");
    const message = $("#login-message");
    if (!email || !password) { message.textContent = "Informe seu e-mail e sua senha."; return; }
    message.textContent = "Conferindo seus dados...";
    try {
      const result = await GIE.request("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, senha: password })
      });
      if (result.token) sessionStorage.setItem("gie_token", result.token);
      if (result.aluno) GIE.write("gie_user", result.aluno);
      window.location.href = "aluno.html";
    } catch (error) {
      message.textContent = error.message.includes("Failed to fetch")
        ? "Não foi possível conectar ao servidor. Verifique se o backend está iniciado."
        : error.message;
    }
  });

  $("#toggle-password")?.addEventListener("click", () => {
    const field = $("#password");
    if (!field) return;
    const showing = field.type === "text";
    field.type = showing ? "password" : "text";
    $("#toggle-password").setAttribute("aria-label", showing ? "Mostrar senha" : "Ocultar senha");
  });
  $("#forgot-password")?.addEventListener("click", (event) => {
    event.preventDefault();
    const message = $("#login-message");
    if (message) message.textContent = "A recuperação de senha será disponibilizada após a configuração do serviço de autenticação.";
  });
  $("#signup-link")?.addEventListener("click", (event) => {
    event.preventDefault();
    const message = $("#login-message");
    if (message) window.location.href = "cadastro.html";
  });

  // Navegação responsiva.
  $("#menu-toggle")?.addEventListener("click", () => $("#sidebar")?.classList.toggle("open"));
  document.addEventListener("click", (event) => {
    const sidebar = $("#sidebar");
    if (!sidebar || !sidebar.classList.contains("open")) return;
    if (!sidebar.contains(event.target) && !$("#menu-toggle")?.contains(event.target)) sidebar.classList.remove("open");
  });

  // Catálogo: filtros combinados de disciplina, ano e texto.
  let subject = "Todas";
  const search = $("#activity-search");
  const year = $("#year-filter");
  function filterCatalog() {
    const term = (search?.value || "").toLocaleLowerCase("pt-BR");
    const selectedYear = year?.value || "Todos";
    let visible = 0;
    $$(".catalog-card").forEach(card => {
      const matchSubject = subject === "Todas" || card.dataset.subject === subject;
      const matchYear = selectedYear === "Todos" || card.dataset.year === selectedYear;
      const matchText = `${card.dataset.title} ${card.dataset.subject}`.toLocaleLowerCase("pt-BR").includes(term);
      const show = matchSubject && matchYear && matchText;
      card.hidden = !show;
      if (show) visible += 1;
    });
    const empty = $("#empty-activities");
    if (empty) empty.hidden = visible > 0;
  }
  $$("#subject-filters [data-filter]").forEach(button => button.addEventListener("click", () => {
    subject = button.dataset.filter;
    $$("#subject-filters [data-filter]").forEach(item => item.classList.toggle("selected", item === button));
    filterCatalog();
  }));
  search?.addEventListener("input", filterCatalog);
  year?.addEventListener("change", filterCatalog);

  // Modal de confirmação: registra a seleção local, sem simular conclusão de atividade.
  const modal = $("#activity-modal");
  let pendingActivity = "";
  const closeModal = () => { if (modal) modal.hidden = true; };
  $$("[data-start-activity]").forEach(button => button.addEventListener("click", () => {
    pendingActivity = button.dataset.startActivity || "Atividade";
    $("#modal-title").textContent = `Iniciar ${pendingActivity}?`;
    $("#modal-description").textContent = "Confirme para registrar a escolha. A atividade será aberta quando seu conteúdo interativo estiver conectado.";
    modal.hidden = false;
    $("#modal-confirm")?.focus();
  }));
  $("#modal-close")?.addEventListener("click", closeModal);
  $("#modal-cancel")?.addEventListener("click", closeModal);
  modal?.addEventListener("click", event => { if (event.target === modal) closeModal(); });
  $("#modal-confirm")?.addEventListener("click", () => {
    GIE.write("gie_last_activity", { title: pendingActivity, selectedAt: new Date().toISOString() });
    closeModal();
    showToast(`"${pendingActivity}" foi selecionada. A próxima etapa é conectar o conteúdo da atividade.`);
  });

  // Dicas demonstrativas do Navi — substituir pela API de IA após integração.
  const tips = [
    "Que tal dividir um desafio grande em pequenas etapas?",
    "Leia o enunciado com calma e destaque as informações importantes.",
    "Errar faz parte: observe sua tentativa e experimente outra estratégia.",
    "Uma pausa curta também ajuda o cérebro a organizar o que aprendeu."
  ];
  let tipIndex = 0;
  $("#navi-tip-button")?.addEventListener("click", () => {
    tipIndex = (tipIndex + 1) % tips.length;
    const paragraph = $(".navi-tip p");
    if (paragraph) paragraph.textContent = tips[tipIndex];
  });
  $("#navi-help")?.addEventListener("click", () => showToast("O assistente Navi será conectado ao serviço de IA educacional."));
  function showToast(message) {
    const toast = $("#toast");
    if (!toast) return;
    toast.textContent = message;
    toast.classList.add("show");
    window.clearTimeout(showToast.timeout);
    showToast.timeout = window.setTimeout(() => toast.classList.remove("show"), 3400);
  }
});