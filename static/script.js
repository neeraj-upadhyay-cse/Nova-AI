const input = document.getElementById("userInput");
const messages = document.getElementById("messages");
const chatList = document.getElementById("chatList");

// ==========================================
// CHAT HISTORY - MYSQL BACKEND
// ==========================================

let chatHistory = [];
let currentChatId = null;
let chatSearchInput = null;


// ==========================================
// LOAD CHAT HISTORY FROM MYSQL
// ==========================================

async function loadChatHistoryFromServer() {

    try {

        const response = await fetch("/chats", {
            method: "GET",
            credentials: "same-origin"
        });

        if (!response.ok) {
            throw new Error("Unable to load chat history.");
        }

        const data = await response.json();

        const serverChats = Array.isArray(data)
            ? data
            : (data.chats || []);

        chatHistory = serverChats.map(chat => ({
            id: String(chat.id),
            title: chat.title || "New Chat",
            messages: Array.isArray(chat.messages)
                ? chat.messages
                : []
        }));

        displayChatHistory();

    } catch (error) {

        console.error("Chat History Load Error:", error);

        chatHistory = [];

        displayChatHistory();

    }

}


// ==========================================
// CHAT SEARCH
// ==========================================

function createChatSearch() {

    if (!chatList) return;

    if (document.getElementById("chatSearchInput")) {
        chatSearchInput = document.getElementById("chatSearchInput");
        return;
    }

    chatSearchInput = document.createElement("input");

    chatSearchInput.id = "chatSearchInput";
    chatSearchInput.className = "chat-search-input";
    chatSearchInput.type = "text";
    chatSearchInput.placeholder = "🔍 Search chats...";
    chatSearchInput.autocomplete = "off";

    chatList.parentNode.insertBefore(
        chatSearchInput,
        chatList
    );

    chatSearchInput.addEventListener("input", function () {
        displayChatHistory(chatSearchInput.value);
    });

}


// ==========================================
// DISPLAY CHAT HISTORY
// ==========================================

function displayChatHistory(searchText = "") {

    if (!chatList) return;

    chatList.innerHTML = "";

    const search = searchText.trim().toLowerCase();

    const filteredChats = chatHistory.filter(chat => {

        if (!search) return true;

        return (chat.title || "New Chat")
            .toLowerCase()
            .includes(search);

    });

    if (filteredChats.length === 0 && search) {

        const noResult = document.createElement("div");

        noResult.className = "no-chat-results";
        noResult.textContent = "No chats found";

        chatList.appendChild(noResult);

        return;

    }

    filteredChats.forEach(chat => {

        const chatItem = document.createElement("div");

        chatItem.className = "chat-history-item";

        if (String(chat.id) === String(currentChatId)) {
            chatItem.classList.add("active-chat");
        }

        const title = document.createElement("span");

        title.className = "chat-history-title";
        title.textContent = chat.title || "New Chat";
        title.title = chat.title || "New Chat";

        const deleteButton = document.createElement("button");

        deleteButton.className = "delete-chat-button";
        deleteButton.type = "button";
        deleteButton.textContent = "🗑️";
        deleteButton.title = "Delete chat";

        deleteButton.setAttribute(
            "aria-label",
            "Delete chat: " + (chat.title || "New Chat")
        );

        deleteButton.addEventListener("click", function (event) {

            event.stopPropagation();

            deleteChat(chat.id);

        });

        chatItem.appendChild(title);
        chatItem.appendChild(deleteButton);

        chatItem.addEventListener("click", function () {
            loadChat(chat.id);
        });

        chatList.appendChild(chatItem);

    });

}


// ==========================================
// DELETE CHAT FROM MYSQL
// ==========================================

async function deleteChat(chatId) {

    const chat = chatHistory.find(
        item => String(item.id) === String(chatId)
    );

    if (!chat) return;

    const confirmed = window.confirm(
        'Delete "' + (chat.title || "New Chat") +
        '"? This cannot be undone.'
    );

    if (!confirmed) return;

    try {

        const response = await fetch(
            "/chats/" + encodeURIComponent(chatId),
            {
                method: "DELETE",
                credentials: "same-origin"
            }
        );

        if (!response.ok) {

            const errorData = await response.json().catch(() => ({}));

            throw new Error(
                errorData.message || "Unable to delete chat."
            );

        }

        chatHistory = chatHistory.filter(
            item => String(item.id) !== String(chatId)
        );

        if (String(currentChatId) === String(chatId)) {

            currentChatId = null;

            newChat();

        } else {

            displayChatHistory(
                chatSearchInput ? chatSearchInput.value : ""
            );

        }

    } catch (error) {

        console.error("Delete Chat Error:", error);

        alert(error.message || "Unable to delete chat.");

    }

}


// ==========================================
// SAVE CURRENT CHAT TO MYSQL
// ==========================================

async function saveChatHistory() {

    const currentSearch = chatSearchInput
        ? chatSearchInput.value
        : "";

    displayChatHistory(currentSearch);

    const currentChat = getCurrentChat();

    if (!currentChat || currentChat.messages.length === 0) {
        return false;
    }

    try {

        const response = await fetch("/chats", {
            method: "POST",
            credentials: "same-origin",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                id: String(currentChat.id),
                title: currentChat.title || "New Chat",
                messages: currentChat.messages
            })
        });

        if (!response.ok) {

            const errorData = await response.json().catch(() => ({}));

            throw new Error(
                errorData.message || "Unable to save chat."
            );

        }

        return true;

    } catch (error) {

        console.error("Save Chat Error:", error);

        return false;

    }

}


// ==========================================
// CREATE NEW CHAT
// ==========================================

function createNewChat(title) {

    const chat = {
        id: "chat_" + Date.now() + "_" +
            Math.random().toString(36).substring(2, 8),
        title: title,
        messages: []
    };

    chatHistory.unshift(chat);

    currentChatId = chat.id;

    displayChatHistory();

    return chat;

}


// ==========================================
// GET CURRENT CHAT
// ==========================================

function getCurrentChat() {

    return chatHistory.find(
        chat => String(chat.id) === String(currentChatId)
    );

}


// ==========================================
// GET CURRENT TIME
// ==========================================

function getMessageTime() {

    const now = new Date();

    return now.toLocaleTimeString(
        [],
        {
            hour: "2-digit",
            minute: "2-digit"
        }
    );

}


// ==========================================
// CREATE USER MESSAGE UI
// ==========================================

function createUserMessageUI(content, time = null) {

    const userMessage = document.createElement("div");

    userMessage.className = "message user";

    userMessage.innerHTML = `

        <div class="message-content">

            ${escapeHTML(content)}

            ${
                time
                ? `
                    <div class="message-time">
                        ${escapeHTML(time)}
                    </div>
                `
                : ""
            }

        </div>

    `;

    return userMessage;

}


// ==========================================
// CREATE AI MESSAGE UI
// ==========================================

function createAIMessageUI(
    content,
    messageIndex = null,
    time = null
) {

    const aiMessage = document.createElement("div");

    aiMessage.className = "message bot";

    aiMessage.innerHTML = `

        <div class="nova-icon">
            ✦
        </div>

        <div class="ai-message-wrapper">

            <div class="message-content">

                ${escapeHTML(content)}

                ${
                    time
                    ? `
                        <div class="message-time">
                            ${escapeHTML(time)}
                        </div>
                    `
                    : ""
                }

            </div>

            <div class="message-actions">

                <button
                    class="message-action copy-action"
                    type="button"
                    title="Copy"
                    onclick="copyAIMessage(this)"
                >
                    📋
                </button>

                <button
                    class="message-action regenerate-action"
                    type="button"
                    title="Regenerate"
                    onclick="regenerateMessage(this)"
                >
                    🔄
                </button>

                <button
                    class="message-action delete-action"
                    type="button"
                    title="Delete"
                    onclick="deleteMessage(this)"
                >
                    🗑️
                </button>

            </div>

        </div>

    `;

    if (messageIndex !== null) {
        aiMessage.dataset.messageIndex = messageIndex;
    }

    return aiMessage;

}


// ==========================================
// SEND MESSAGE
// ==========================================

async function sendMessage() {

    if (!input) return;

    const message = input.value.trim();

    if (!message) return;

    const welcome = document.querySelector(".welcome");

    if (welcome) {
        welcome.remove();
    }

    // CREATE NEW CHAT IF NEEDED

    if (!currentChatId) {

        let title = message.substring(0, 30);

        if (message.length > 30) {
            title += "...";
        }

        createNewChat(title);

    }

    const currentChat = getCurrentChat();

    if (!currentChat) return;

    const messageTime = getMessageTime();

    // SHOW USER MESSAGE

    const userMessage = createUserMessageUI(
        message,
        messageTime
    );

    if (messages) {
        messages.appendChild(userMessage);
    }

    // SAVE USER MESSAGE

    currentChat.messages.push({

        role: "user",

        content: message,

        time: messageTime

    });

    await saveChatHistory();

    input.value = "";

    // AI LOADING

    const aiMessage = document.createElement("div");

    aiMessage.className = "message bot";

    aiMessage.innerHTML = `

        <div class="nova-icon">
            ✦
        </div>

        <div class="ai-message-wrapper">

            <div class="message-content nova-loading">

                <span>
                    NovaAI is thinking
                </span>

                <span class="typing-dots">
                    <span>●</span>
                    <span>●</span>
                    <span>●</span>
                </span>

            </div>

        </div>

    `;

    if (messages) {

        messages.appendChild(aiMessage);

        messages.scrollTop = messages.scrollHeight;

    }

    // SEND REQUEST TO FLASK

    try {

        const formData = new FormData();

        formData.append("message", message);

        const contextMessages = currentChat.messages.slice(-20);

        formData.append(
            "history",
            JSON.stringify(contextMessages)
        );

        const response = await fetch("/chat", {
            method: "POST",
            body: formData,
            credentials: "same-origin"
        });

        if (!response.ok) {

            let errorMessage = "Server error";

            try {

                const errorData = await response.json();

                errorMessage =
                    errorData.reply ||
                    errorData.message ||
                    errorMessage;

            } catch (e) {

                errorMessage = "Server returned an error.";

            }

            throw new Error(errorMessage);

        }

        const data = await response.json();

        const aiReply = data.reply || "No response received.";

        const aiTime = getMessageTime();

        const newAIMessage = createAIMessageUI(
            aiReply,
            currentChat.messages.length,
            aiTime
        );

        aiMessage.replaceWith(newAIMessage);

        // SAVE AI RESPONSE

        currentChat.messages.push({

            role: "assistant",

            content: aiReply,

            time: aiTime

        });

        await saveChatHistory();

    } catch (error) {

        console.error("NovaAI Error:", error);

        const errorText =
            error.message || "Sorry, something went wrong.";

        aiMessage.innerHTML = `

            <div class="nova-icon">
                ✦
            </div>

            <div class="ai-message-wrapper">

                <div class="message-content">
                    ${escapeHTML(errorText)}
                </div>

                <div class="message-actions">

                    <button
                        class="message-action delete-action"
                        type="button"
                        title="Delete"
                        onclick="deleteMessage(this)"
                    >
                        🗑️
                    </button>

                </div>

            </div>

        `;

    }

    if (messages) {
        messages.scrollTop = messages.scrollHeight;
    }

}


// ==========================================
// COPY AI MESSAGE
// ==========================================

async function copyAIMessage(button) {

    const wrapper = button.closest(".ai-message-wrapper");

    if (!wrapper) return;

    const contentElement = wrapper.querySelector(".message-content");

    if (!contentElement) return;

    const clonedContent = contentElement.cloneNode(true);

    const timeElement = clonedContent.querySelector(".message-time");

    if (timeElement) {
        timeElement.remove();
    }

    const text = clonedContent.textContent.trim();

    try {

        await navigator.clipboard.writeText(text);

        const oldText = button.textContent;

        button.textContent = "✓";
        button.title = "Copied";

        setTimeout(function () {

            button.textContent = oldText;
            button.title = "Copy";

        }, 1500);

    } catch (error) {

        console.error("Copy failed:", error);

        alert("Unable to copy this message.");

    }

}


// ==========================================
// DELETE MESSAGE
// ==========================================

async function deleteMessage(button) {

    const messageElement = button.closest(".message");

    if (!messageElement) return;

    const currentChat = getCurrentChat();

    if (!currentChat) {

        messageElement.remove();

        return;

    }

    const botElements = Array.from(
        messages.querySelectorAll(".message.bot")
    );

    const botPosition = botElements.indexOf(messageElement);

    if (
        messageElement.classList.contains("bot") &&
        botPosition !== -1
    ) {

        const assistantMessages = currentChat.messages.filter(
            item => item.role === "assistant"
        );

        const targetAssistant = assistantMessages[botPosition];

        if (targetAssistant) {

            const historyIndex = currentChat.messages.indexOf(
                targetAssistant
            );

            if (historyIndex !== -1) {
                currentChat.messages.splice(historyIndex, 1);
            }

        }

    }

    messageElement.remove();

    await saveChatHistory();

}


// ==========================================
// REGENERATE AI MESSAGE
// ==========================================

async function regenerateMessage(button) {

    const aiMessageElement = button.closest(".message.bot");

    if (!aiMessageElement) return;

    const currentChat = getCurrentChat();

    if (!currentChat) return;

    const botElements = Array.from(
        messages.querySelectorAll(".message.bot")
    );

    const botPosition = botElements.indexOf(aiMessageElement);

    const assistantMessages = currentChat.messages.filter(
        item => item.role === "assistant"
    );

    const oldAssistantMessage = assistantMessages[botPosition];

    if (!oldAssistantMessage) return;

    const assistantHistoryIndex = currentChat.messages.indexOf(
        oldAssistantMessage
    );

    if (assistantHistoryIndex === -1) return;

    // FIND ORIGINAL USER MESSAGE

    let userMessage = null;

    for (
        let i = assistantHistoryIndex - 1;
        i >= 0;
        i--
    ) {

        if (currentChat.messages[i].role === "user") {

            userMessage = currentChat.messages[i];

            break;

        }

    }

    if (!userMessage) {

        alert("Original user message not found.");

        return;

    }

    const messageText = userMessage.content.trim();

    const wrapper = aiMessageElement.querySelector(
        ".ai-message-wrapper"
    );

    if (wrapper) {

        wrapper.innerHTML = `

            <div class="message-content nova-loading">

                <span>
                    NovaAI is regenerating
                </span>

                <span class="typing-dots">
                    <span>●</span>
                    <span>●</span>
                    <span>●</span>
                </span>

            </div>

        `;

    }

    button.disabled = true;

    try {

        const formData = new FormData();

        formData.append("message", messageText);

        const historyBeforeAnswer = currentChat.messages.slice(
            0,
            assistantHistoryIndex
        );

        formData.append(
            "history",
            JSON.stringify(historyBeforeAnswer.slice(-20))
        );

        const response = await fetch("/chat", {
            method: "POST",
            body: formData,
            credentials: "same-origin"
        });

        if (!response.ok) {

            let errorMessage = "Unable to regenerate response.";

            try {

                const errorData = await response.json();

                errorMessage =
                    errorData.reply ||
                    errorData.message ||
                    errorMessage;

            } catch (e) {
                // Keep default error.
            }

            throw new Error(errorMessage);

        }

        const data = await response.json();

        const newReply = data.reply || "No response received.";

        const newTime = getMessageTime();

        currentChat.messages[assistantHistoryIndex] = {

            role: "assistant",

            content: newReply,

            time: newTime

        };

        await saveChatHistory();

        const newAIMessage = createAIMessageUI(
            newReply,
            assistantHistoryIndex,
            newTime
        );

        aiMessageElement.replaceWith(newAIMessage);

    } catch (error) {

        console.error("Regenerate Error:", error);

        if (wrapper) {

            wrapper.innerHTML = `

                <div class="message-content">

                    ${escapeHTML(
                        error.message ||
                        "Unable to regenerate response."
                    )}

                </div>

                <div class="message-actions">

                    <button
                        class="message-action regenerate-action"
                        type="button"
                        title="Regenerate"
                        onclick="regenerateMessage(this)"
                    >
                        🔄
                    </button>

                    <button
                        class="message-action delete-action"
                        type="button"
                        title="Delete"
                        onclick="deleteMessage(this)"
                    >
                        🗑️
                    </button>

                </div>

            `;

        }

    }

    if (messages) {
        messages.scrollTop = messages.scrollHeight;
    }

}


// ==========================================
// LOAD OLD CHAT
// ==========================================

function loadChat(chatId) {

    const chat = chatHistory.find(
        item => String(item.id) === String(chatId)
    );

    if (!chat) return;

    currentChatId = chat.id;

    messages.innerHTML = "";

    chat.messages.forEach((message, index) => {

        const messageTime = message.time || "";

        if (message.role === "user") {

            const userMessage = createUserMessageUI(
                message.content,
                messageTime
            );

            messages.appendChild(userMessage);

        }

        else if (message.role === "assistant") {

            const aiMessage = createAIMessageUI(
                message.content,
                index,
                messageTime
            );

            messages.appendChild(aiMessage);

        }

    });

    displayChatHistory(
        chatSearchInput
            ? chatSearchInput.value
            : ""
    );

    messages.scrollTop = messages.scrollHeight;

}


// ==========================================
// NEW CHAT
// ==========================================

function newChat() {

    currentChatId = null;

    messages.innerHTML = `

        <div class="welcome">

            <div class="nova-icon">
                ✦
            </div>

            <h1>
                How can I help you today?
            </h1>

            <p>
                Ask NovaAI anything.
                You can start a conversation below.
            </p>

            <div class="suggestions">

                <button
                    onclick="useSuggestion('Explain Java in simple words')"
                >
                    Explain Java
                </button>

                <button
                    onclick="useSuggestion('Give me a Python project idea')"
                >
                    Python Project
                </button>

                <button
                    onclick="useSuggestion('Help me learn DSA')"
                >
                    Learn DSA
                </button>

            </div>

        </div>

    `;

    input.value = "";

    input.focus();

    displayChatHistory(
        chatSearchInput
            ? chatSearchInput.value
            : ""
    );

}


// ==========================================
// SUGGESTION
// ==========================================

function useSuggestion(text) {

    input.value = text;

    input.focus();

    sendMessage();

}


// ==========================================
// ENTER KEY
// ==========================================

function handleKey(event) {

    if (
        event.key === "Enter" &&
        !event.shiftKey
    ) {

        event.preventDefault();

        sendMessage();

    }

}


// ==========================================
// ESCAPE HTML
// ==========================================

function escapeHTML(text) {

    const div = document.createElement("div");

    div.textContent = String(text ?? "");

    return div.innerHTML;

}


// ==========================================
// INITIALIZE
// ==========================================

createChatSearch();

loadChatHistoryFromServer();
