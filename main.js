// État global de l'application
let messages = [];
let isTyping = false;

// Éléments DOM
const messagesContainer = document.getElementById("messagesContainer");
const messageInput = document.getElementById("messageInput");
const sendBtn = document.getElementById("sendBtn");

// Initialisation
document.addEventListener("DOMContentLoaded", function () {
  loadChatHistory();
  setupEventListeners();
  renderMessages();
});

function setupEventListeners() {
  // Auto-resize du textarea
  messageInput.addEventListener("input", function () {
    this.style.height = "auto";
    this.style.height = Math.min(this.scrollHeight, 120) + "px";

    // Activer/désactiver le bouton send
    sendBtn.disabled = this.value.trim() === "";
  });

  // Gestion des touches
  messageInput.addEventListener("keydown", function (e) {
    if (e.key === "Enter") {
      if (e.shiftKey) {
        // Shift+Enter = nouvelle ligne
        return;
      } else {
        // Enter = envoyer
        e.preventDefault();
        if (!sendBtn.disabled) {
          sendMessage();
        }
      }
    }
  });

  // Focus automatique
  messageInput.focus();
}

function sendSuggestedMessage(text) {
  messageInput.value = text;
  messageInput.style.height = "auto";
  messageInput.style.height = Math.min(messageInput.scrollHeight, 120) + "px";
  sendBtn.disabled = false;
  sendMessage();
}

async function sendMessage() {
  const text = messageInput.value.trim();
  if (!text || isTyping) return;

  // Ajouter le message utilisateur
  const userMessage = {
    role: "user",
    content: text,
    timestamp: new Date(),
  };

  messages.push(userMessage);
  messageInput.value = "";
  messageInput.style.height = "auto";
  sendBtn.disabled = true;

  renderMessages();
  showTypingIndicator();

  try {
    // Appel API
    const response = await callAI(messages);

    // Ajouter la réponse de l'assistant
    const assistantMessage = {
      role: "assistant",
      content: response,
      timestamp: new Date(),
    };

    messages.push(assistantMessage);
    hideTypingIndicator();
    renderMessages();
    saveChatHistory();
  } catch (error) {
    console.error("Erreur lors de l'appel API:", error);
    hideTypingIndicator();

    // Message d'erreur
    const errorMessage = {
      role: "assistant",
      content: "Désolé, une erreur s'est produite. Veuillez réessayer.",
      timestamp: new Date(),
    };

    messages.push(errorMessage);
    renderMessages();
    saveChatHistory();
  }

  messageInput.focus();
}

async function callAI(messages) {
  try {
    const response = await fetch("http://localhost:11434/api/chat", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ messages }),
    });

    if (!response.ok) {
      throw new Error("Erreur réseau");
    }

    const data = await response.json();
    return data.message || data.response;
  } catch (error) {
    // Mock response si l'API n'existe pas
    const delay = Math.random() * 400 + 800; // 800-1200ms

    await new Promise((resolve) => setTimeout(resolve, delay));

    const lastUserMessage = messages[messages.length - 1];
    return `Echo: ${lastUserMessage.content}`;
  }
}

function showTypingIndicator() {
  isTyping = true;
  const typingElement = document.createElement("div");
  typingElement.className = "message assistant";
  typingElement.id = "typing-indicator";
  typingElement.innerHTML = `
                <div class="typing-indicator">
                    <div class="typing-dots">
                        <div class="typing-dot"></div>
                        <div class="typing-dot"></div>
                        <div class="typing-dot"></div>
                    </div>
                </div>
            `;

  messagesContainer.appendChild(typingElement);
  scrollToBottom();
}

function hideTypingIndicator() {
  isTyping = false;
  const typingElement = document.getElementById("typing-indicator");
  if (typingElement) {
    typingElement.remove();
  }
}

function renderMessages() {
  // Si aucun message, afficher l'état vide
  if (messages.length === 0) {
    messagesContainer.innerHTML = `
                    <div class="empty-state">
                        <h2>Bonjour ! 👋</h2>
                        <p>Comment puis-je vous aider aujourd'hui ?</p>
                        <div class="suggested-prompts">
                            <button class="suggested-prompt" onclick="sendSuggestedMessage('Expliquez-moi le machine learning en termes simples')">
                                Expliquez-moi le machine learning en termes simples
                            </button>
                            <button class="suggested-prompt" onclick="sendSuggestedMessage('Aidez-moi à écrire un email professionnel')">
                                Aidez-moi à écrire un email professionnel
                            </button>
                            <button class="suggested-prompt" onclick="sendSuggestedMessage('Donnez-moi des idées créatives pour un projet')">
                                Donnez-moi des idées créatives pour un projet
                            </button>
                        </div>
                    </div>
                `;
    return;
  }

  messagesContainer.innerHTML = messages
    .map((message) => {
      const formattedTime = formatTimestamp(message.timestamp);
      const processedContent = processMarkdown(message.content);

      return `
                    <div class="message ${message.role}" role="listitem">
                        <div class="message-bubble">
                            <div class="message-content">${processedContent}</div>
                            <div class="message-timestamp">${formattedTime}</div>
                        </div>
                    </div>
                `;
    })
    .join("");

  scrollToBottom();
}

function processMarkdown(text) {
  // Support Markdown simple
  return (
    text
      // Titres
      .replace(/^### (.*$)/gm, "<h3>$1</h3>")
      .replace(/^## (.*$)/gm, "<h2>$1</h2>")
      .replace(/^# (.*$)/gm, "<h1>$1</h1>")

      // Code blocks
      .replace(/```([^`]+)```/g, "<pre><code>$1</code></pre>")

      // Inline code
      .replace(/`([^`]+)`/g, "<code>$1</code>")

      // Bold
      .replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>")

      // Italic
      .replace(/\*(.*?)\*/g, "<em>$1</em>")

      // Listes à puces
      .replace(/^\* (.*)$/gm, "<li>$1</li>")
      .replace(/(<li>.*<\/li>)/s, "<ul>$1</ul>")

      // Listes numérotées
      .replace(/^\d+\. (.*)$/gm, "<li>$1</li>")
      .replace(/(<li>.*<\/li>)/s, "<ol>$1</ol>")

      // Nouvelles lignes
      .replace(/\n/g, "<br>")
  );
}

function formatTimestamp(timestamp) {
  const date = new Date(timestamp);
  return date.toLocaleTimeString("fr-FR", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function scrollToBottom() {
  requestAnimationFrame(() => {
    messagesContainer.scrollTop = messagesContainer.scrollHeight;
  });
}

function resetChat() {
  if (confirm("Êtes-vous sûr de vouloir réinitialiser la conversation ?")) {
    messages = [];
    localStorage.removeItem("chat_history");
    renderMessages();
    messageInput.focus();
  }
}

function saveChatHistory() {
  try {
    localStorage.setItem("chat_history", JSON.stringify(messages));
  } catch (error) {
    console.warn("Impossible de sauvegarder l'historique:", error);
  }
}

function loadChatHistory() {
  try {
    const saved = localStorage.getItem("chat_history");
    if (saved) {
      messages = JSON.parse(saved);
      // Convertir les timestamps en objets Date
      messages.forEach((msg) => {
        msg.timestamp = new Date(msg.timestamp);
      });
    }
  } catch (error) {
    console.warn("Impossible de charger l'historique:", error);
    messages = [];
  }
}
