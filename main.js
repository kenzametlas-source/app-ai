const el = {
  box: document.getElementById('messagesContainer'),
  empty: document.getElementById('emptyState'),
  input: document.getElementById('messageInput'),
  send: document.getElementById('sendBtn'),
};

const STORAGE_KEY = 'chat_history_messages_v1';
let history = loadHistory(); // [{role, content, ts}, ...]

init();

function init() {
  el.input.addEventListener('input', onInput);
  el.input.addEventListener('keydown', onKeyDown);
  el.send.addEventListener('click', sendMessage);

  if (history.length) {
    el.empty?.remove();
    history.forEach(m => renderMessage(m.role, m.content, m.ts));
    scrollToBottom();
  }
  updateSendState();
}

function onInput() {
  autoResize(el.input);
  updateSendState();
}

function onKeyDown(e) {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault();
    sendMessage();
  }
}

function updateSendState() {
  el.send.disabled = !el.input.value.trim();
}

function autoResize(t) {
  t.style.height = '24px';
  t.style.height = Math.min(t.scrollHeight, 120) + 'px';
}

function sendSuggestedMessage(text) {
  el.input.value = text;
  updateSendState();
  sendMessage();
}

async function sendMessage() {
  const text = el.input.value.trim();
  if (!text) return;

  // clear input
  el.input.value = '';
  updateSendState();
  autoResize(el.input);

  // remove empty state on first message
  if (el.empty) { el.empty.remove(); el.empty = null; }

  push('user', text);
  const stopTyping = showTyping();

  try {
    const assistantText = await callBackend([...history.map(({role, content}) => ({role, content})), { role:'user', content:text }]);
    stopTyping();
    push('assistant', assistantText || '(réponse vide)');
  } catch (err) {
    stopTyping();
    console.error(err);
    push('assistant', "Oups, l’IA n’a pas répondu. Vérifie que le backend est lancé.");
  }
}

function renderMessage(role, content, ts = Date.now()) {
  const row = document.createElement('div');
  row.className = `message ${role}`;

  const bubble = document.createElement('div');
  bubble.className = 'message-bubble';

  const contentDiv = document.createElement('div');
  contentDiv.className = 'message-content';
  contentDiv.innerHTML = renderBasicMarkdown(content);

  const tsDiv = document.createElement('div');
  tsDiv.className = 'message-timestamp';
  tsDiv.textContent = new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  bubble.appendChild(contentDiv);
  row.appendChild(bubble);
  el.box.appendChild(row);
  el.box.appendChild(tsDiv);

  history.push({ role, content, ts });
  saveHistory();
}

function push(role, text) {
  renderMessage(role, text);
  scrollToBottom();
}

function showTyping() {
  const wrap = document.createElement('div');
  wrap.className = 'message assistant';

  const indicator = document.createElement('div');
  indicator.className = 'typing-indicator';
  indicator.innerHTML = `
    <div class="typing-dots">
      <div class="typing-dot"></div>
      <div class="typing-dot"></div>
      <div class="typing-dot"></div>
    </div>
  `;
  wrap.appendChild(indicator);
  el.box.appendChild(wrap);
  scrollToBottom();
  return () => wrap.remove();
}

function scrollToBottom() {
  el.box.scrollTo({ top: el.box.scrollHeight, behavior: 'smooth' });
}

function saveHistory() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(history));
}
function loadHistory() {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]'); } catch { return []; }
}

function resetChat() {
  if (!confirm('Effacer la conversation ?')) return;
  history = [];
  saveHistory();
  el.box.innerHTML = '';
  // recrée l’empty state
  const empty = document.createElement('div');
  empty.className = 'empty-state';
  empty.innerHTML = `
    <h2>Bonjour ! 👋</h2>
    <p>Comment puis-je t’aider aujourd’hui ?</p>
    <div class="suggested-prompts">
      <button class="suggested-prompt" onclick="sendSuggestedMessage('Explique-moi le machine learning simplement')">Explique-moi le machine learning simplement</button>
      <button class="suggested-prompt" onclick="sendSuggestedMessage('Aide-moi à écrire un email pro')">Aide-moi à écrire un email pro</button>
      <button class="suggested-prompt" onclick="sendSuggestedMessage('Idées créatives pour un projet')">Idées créatives pour un projet</button>
    </div>
  `;
  el.box.appendChild(empty);
}

function renderBasicMarkdown(md) {
  // ultra-light markdown (titres, listes, code bloc)
  md = md
    .replace(/```([\s\S]*?)```/g, (m, code) => `<pre><code>${escapeHtml(code)}</code></pre>`)
    .replace(/^### (.*)$/gim, '<h3>$1</h3>')
    .replace(/^## (.*)$/gim, '<h2>$1</h2>')
    .replace(/^# (.*)$/gim, '<h1>$1</h1>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/\*([^*]+)\*/g, '<em>$1</em>')
    .replace(/^- (.*)$/gim, '<li>$1</li>')
    .replace(/^(?:<li>.*<\/li>\n?)+/gim, m => `<ul>${m}</ul>`)
    .replace(/\n/g, '<br>');
  return md;
}
function escapeHtml(s) { return s.replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }

// === Appel backend ===
// Attendu: POST /api/chat { messages:[{role,content},...] } -> { content: "..." }
async function callBackend(messages) {
  const r = await fetch('http://localhost:11434/api/chat', {
    method: 'POST',
    headers: { 'Content-Type':'application/json' },
    body: JSON.stringify({ messages })
  });
  if (!r.ok) throw new Error(await r.text());
  const data = await r.json();
  return data?.content || '';
}

// expose reset pour le bouton dans le HTML
window.resetChat = resetChat;
window.sendSuggestedMessage = sendSuggestedMessage;

