
import { auth, db } from "./firebase.js";

import {
    onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";

import {
    collection,
    query,
    where,
    onSnapshot,
    addDoc,
    doc,
    updateDoc,
    serverTimestamp,
    arrayUnion
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";


/* =========================
   ELEMENTS
========================= */

const conversationList = document.getElementById("conversation-list");
const conversationCount = document.getElementById("conversation-count");
const chatWindow = document.getElementById("chat-window");
const chatSearch = document.getElementById("chat-search");
const chatContainer = document.querySelector(".chat-container");


/* =========================
   STATE
========================= */

let currentUser = null;
let conversations = [];
let selectedConversation = null;

let unsubscribeConversations = null;
let unsubscribeMessages = null;

let unreadCounts = {};


/* =========================
   HELPERS
========================= */

function getOtherUserId(conversation) {
    return (conversation.participantIds || [])
        .find(id => id !== currentUser?.uid);
}


function getOtherUserInfo(conversation) {
    const otherId = getOtherUserId(conversation);
    const names = conversation.participantNames || {};
    const details = conversation.participantDetails || {};

    let name = "EcoFind User";
    let isGuest = false;

    if (otherId && Array.isArray(names)) {
        const index = conversation.participantIds?.indexOf(otherId);

        if (index >= 0 && names[index]) {
            name = names[index];
        }

    } else if (otherId && names[otherId]) {
        name = names[otherId];
    }

    if (otherId && details[otherId]) {
        const info = details[otherId];

        name = info.displayName || info.name || name;

        isGuest =
            info.isAnonymous === true ||
            info.isGuest === true;
    }

    if (otherId && conversation.participantIsAnonymous?.[otherId]) {
        isGuest = true;
    }

    return {
        name: String(name || "EcoFind User"),
        isGuest
    };
}


function getInitials(name) {
    const words = String(name || "EU")
        .trim()
        .split(/\s+/)
        .filter(Boolean);

    if (words.length === 1) {
        return words[0].slice(0, 2).toUpperCase();
    }

    return (
        words[0][0] +
        words[words.length - 1][0]
    ).toUpperCase();
}


function getVisibleConversations() {
    return conversations.filter(conversation =>
        !(conversation.deletedBy || []).includes(currentUser?.uid)
    );
}


function closeMobileChat() {
    chatContainer?.classList.remove("chat-mobile-open");
}


function openMobileChat() {
    chatContainer?.classList.add("chat-mobile-open");
}


function showEmptyChat() {
    chatWindow.innerHTML = `
        <div class="chat-empty-state">
            <div class="empty-chat-icon">💬</div>
            <h2>Your messages</h2>
            <p>Select a conversation to start chatting.</p>
        </div>
    `;
}


function getSelectedConversation() {
    return conversations.find(
        item => item.id === selectedConversation
    );
}


/* =========================
   CONVERSATION LIST
========================= */

function renderConversations() {
    conversationList.innerHTML = "";

    const searchText = chatSearch.value.trim().toLowerCase();

    const visibleConversations = getVisibleConversations();

    const filtered = visibleConversations.filter(conversation => {
        const user = getOtherUserInfo(conversation);

        return (
            user.name.toLowerCase().includes(searchText) ||
            (conversation.lastMessage || "")
                .toLowerCase()
                .includes(searchText)
        );
    });

    conversationCount.textContent =
        `${visibleConversations.length} conversation${visibleConversations.length === 1 ? "" : "s"}`;

    if (filtered.length === 0) {
        conversationList.innerHTML = `
            <div class="no-conversations">
                <span>💬</span>
                <h3>No conversations found</h3>
                <p>Your conversations will appear here.</p>
            </div>
        `;

        return;
    }

    filtered.forEach(conversation => {
        const user = getOtherUserInfo(conversation);
        const unread = unreadCounts[conversation.id] || 0;

        const item = document.createElement("div");
        item.className = "conversation-item";

        if (conversation.id === selectedConversation) {
            item.classList.add("active");
        }

        if (unread > 0) {
            item.classList.add("unread");
        }

        /* Avatar */

        const avatar = document.createElement("div");
        avatar.className = "conversation-avatar";
        avatar.textContent = getInitials(user.name);

        /* Content */

        const content = document.createElement("div");
        content.className = "conversation-content";

        const top = document.createElement("div");
        top.className = "conversation-top";

        const name = document.createElement("strong");
        name.className = "conversation-name";
        name.textContent = user.name;

        if (user.isGuest) {
            const guest = document.createElement("span");
            guest.className = "conversation-guest";
            guest.textContent = "Guest";

            name.appendChild(guest);
        }

        top.appendChild(name);

        if (unread > 0) {
            const dot = document.createElement("span");

            dot.className = "conversation-unread-dot";
            dot.setAttribute(
                "aria-label",
                `${unread} unread messages`
            );

            top.appendChild(dot);
        }

        const preview = document.createElement("p");
        preview.className = "conversation-preview";
        preview.textContent =
            conversation.status === "closed"
                ? "Conversation closed"
                : conversation.lastMessage || "Start a conversation";

        content.append(top, preview);

        /* Delete button */

        const deleteBtn = document.createElement("button");

        deleteBtn.type = "button";
        deleteBtn.className = "delete-chat-btn";
        deleteBtn.textContent = "Delete";
        deleteBtn.title = "Delete conversation";

        deleteBtn.addEventListener("click", async event => {
            event.stopPropagation();

            const confirmed = confirm(
                "Delete this conversation from your message list?"
            );

            if (!confirmed) return;

            deleteBtn.disabled = true;

            try {
                await updateDoc(
                    doc(db, "conversations", conversation.id),
                    {
                        deletedBy: arrayUnion(currentUser.uid)
                    }
                );

                if (selectedConversation === conversation.id) {
                    selectedConversation = null;

                    if (unsubscribeMessages) {
                        unsubscribeMessages();
                        unsubscribeMessages = null;
                    }

                    closeMobileChat();
                    showEmptyChat();
                }

                window.showToast?.(
                    "Conversation deleted.",
                    "success"
                );

            } catch (error) {
                console.error("Delete error:", error);

                window.showToast?.(
                    "Could not delete conversation.",
                    "error"
                );

                deleteBtn.disabled = false;
            }
        });

        /* Open conversation */

        item.addEventListener("click", () => {
            openConversation(conversation.id);
        });

        item.append(avatar, content, deleteBtn);

        conversationList.appendChild(item);
    });
}


/* =========================
   MESSAGE ELEMENT
========================= */

function createMessageElement(message) {
    const isMine = message.senderId === currentUser.uid;

    const messageElement = document.createElement("div");

    messageElement.className = isMine
        ? "chat-message sent"
        : "chat-message received";

    const avatar = document.createElement("div");
    avatar.className = "chat-avatar";

    if (isMine) {
        avatar.textContent = getInitials(
            currentUser.displayName || "You"
        );

    } else {
        const conversation = getSelectedConversation();

        avatar.textContent = getInitials(
            conversation
                ? getOtherUserInfo(conversation).name
                : "User"
        );
    }

    const text = document.createElement("p");
    text.textContent = message.text || "";

    if (isMine) {
        messageElement.append(text, avatar);
    } else {
        messageElement.append(avatar, text);
    }

    return messageElement;
}


/* =========================
   ACTIVE CHAT STATUS
========================= */

function syncActiveChatStatus() {
    const conversation = getSelectedConversation();

    if (!conversation) return;

    const composeForm = document.getElementById("chat-compose");
    const closeButton = document.getElementById("close-chat-btn");

    let notice = document.getElementById("chat-closed-notice");

    if (conversation.status === "closed") {

        composeForm?.remove();
        closeButton?.remove();

        if (!notice) {
            notice = document.createElement("div");

            notice.id = "chat-closed-notice";
            notice.className = "chat-closed-notice";
            notice.textContent =
                "This conversation has been closed.";
        }

        const messagesContainer =
            document.getElementById("chat-message-list");

        if (messagesContainer && !notice.isConnected) {
            messagesContainer.after(notice);
        }

    } else {
        notice?.remove();
    }
}


/* =========================
   CLOSE CHAT
========================= */

async function closeConversation(conversationId) {
    const confirmed = confirm(
        "Close this conversation for both users?"
    );

    if (!confirmed) return;

    const button = document.getElementById("close-chat-btn");

    if (button) button.disabled = true;

    try {
        await updateDoc(
            doc(db, "conversations", conversationId),
            {
                status: "closed",
                closedAt: serverTimestamp(),
                closedBy: currentUser.uid
            }
        );

        window.showToast?.(
            "Chat closed for both users.",
            "success"
        );

    } catch (error) {
        console.error("Close chat error:", error);

        window.showToast?.(
            "Could not close chat.",
            "error"
        );

        if (button) button.disabled = false;
    }
}


/* =========================
   OPEN CONVERSATION
========================= */

function openConversation(conversationId) {
    if (!currentUser) return;

    const conversation = conversations.find(
        item => item.id === conversationId
    );

    if (!conversation) return;

    if ((conversation.deletedBy || []).includes(currentUser.uid)) {
        return;
    }

    selectedConversation = conversationId;

    renderConversations();
    openMobileChat();

    if (unsubscribeMessages) {
        unsubscribeMessages();
        unsubscribeMessages = null;
    }

    const user = getOtherUserInfo(conversation);

    /* Chat layout */

    chatWindow.innerHTML = `
        <div class="chat-active-header">

            <button type="button"
                class="chat-back-btn"
                id="chat-back-btn"
                aria-label="Back to conversations">
                &#8592;
            </button>

            <div class="chat-header-avatar"
                id="chat-header-avatar"></div>

            <div class="chat-header-info">
                <h3 id="chat-person-name"></h3>
                <p id="chat-item-title"></p>
            </div>

            <button type="button"
                id="close-chat-btn"
                class="close-chat-btn">
                Close Chat
            </button>

        </div>

        <div class="chat-message-list"
            id="chat-message-list">

            <p class="empty-message">Loading messages...</p>

        </div>

        ${conversation.status === "closed" ? "" : `
            <form class="chat-compose" id="chat-compose">

                <input type="text"
                    id="message-input"
                    placeholder="Write a message..."
                    maxlength="1000"
                    autocomplete="off"
                    required>

                <button type="submit">Send</button>

            </form>
        `}
    `;

    /* Header details */

    document.getElementById("chat-back-btn")
        .addEventListener("click", closeMobileChat);

    document.getElementById("chat-header-avatar").textContent =
        getInitials(user.name);

    document.getElementById("chat-person-name").textContent =
        user.name + (user.isGuest ? " (Guest)" : "");

    document.getElementById("chat-item-title").textContent =
        conversation.reportTitle || "EcoFind";

    /* Close button */

    document.getElementById("close-chat-btn")
        .addEventListener("click", () => {
            closeConversation(conversationId);
        });

    syncActiveChatStatus();

    /* Messages listener */

    const messagesContainer =
        document.getElementById("chat-message-list");

    const messagesQuery = query(
        collection(
            db,
            "conversations",
            conversationId,
            "messages"
        )
    );

    unsubscribeMessages = onSnapshot(
        messagesQuery,

        snapshot => {
            if (selectedConversation !== conversationId) return;

            messagesContainer.innerHTML = "";

            if (snapshot.empty) {
                messagesContainer.innerHTML = `
                    <p class="empty-message">
                        No messages yet. Say hello!
                    </p>
                `;

                return;
            }

            const messages = snapshot.docs
                .map(messageDoc => ({
                    id: messageDoc.id,
                    ...messageDoc.data()
                }))
                .sort((a, b) =>
                    (a.createdAt?.toMillis?.() || 0) -
                    (b.createdAt?.toMillis?.() || 0)
                );

            messages.forEach(message => {
                messagesContainer.appendChild(
                    createMessageElement(message)
                );

                /* Read status */

                if (
                    message.senderId !== currentUser.uid &&
                    !(message.readBy || []).includes(currentUser.uid)
                ) {
                    updateDoc(
                        doc(
                            db,
                            "conversations",
                            conversationId,
                            "messages",
                            message.id
                        ),
                        {
                            readBy: arrayUnion(currentUser.uid)
                        }
                    ).catch(error => {
                        console.error("Read status error:", error);
                    });
                }
            });

            messagesContainer.scrollTop =
                messagesContainer.scrollHeight;
        },

        error => {
            console.error("Messages error:", error);

            messagesContainer.textContent =
                "Could not load messages.";
        }
    );


    /* =========================
       SEND MESSAGE
    ========================= */

    const composeForm =
        document.getElementById("chat-compose");

    if (!composeForm) return;

    composeForm.addEventListener("submit", async event => {
        event.preventDefault();

        const input =
            document.getElementById("message-input");

        const messageText = input.value.trim();

        if (!messageText) return;

        const latestConversation = getSelectedConversation();

        if (
            !latestConversation ||
            latestConversation.status === "closed"
        ) {
            window.showToast?.(
                "This conversation has been closed.",
                "error"
            );

            syncActiveChatStatus();
            return;
        }

        const sendButton =
            composeForm.querySelector("button[type='submit']");

        sendButton.disabled = true;

        try {
            await addDoc(
                collection(
                    db,
                    "conversations",
                    conversationId,
                    "messages"
                ),
                {
                    text: messageText,
                    senderId: currentUser.uid,
                    createdAt: serverTimestamp(),
                    readBy: [currentUser.uid]
                }
            );

            await updateDoc(
                doc(db, "conversations", conversationId),
                {
                    lastMessage: messageText,
                    lastSenderId: currentUser.uid,
                    updatedAt: serverTimestamp()
                }
            );

            input.value = "";

        } catch (error) {
            console.error("Message sending error:", error);

            window.showToast?.(
                "Message could not be sent. Please try again.",
                "error"
            );

        } finally {
            if (sendButton.isConnected) {
                sendButton.disabled = false;
            }
        }
    });
}


/* =========================
   UNREAD COUNTS
========================= */

window.addEventListener(
    "ecofind-unread-updated",
    event => {
        unreadCounts = event.detail || {};

        renderConversations();
    }
);


/* =========================
   SEARCH
========================= */

chatSearch.addEventListener(
    "input",
    renderConversations
);


/* =========================
   AUTH + CONVERSATIONS
========================= */

onAuthStateChanged(auth, user => {
    currentUser = user;

    if (unsubscribeConversations) {
        unsubscribeConversations();
        unsubscribeConversations = null;
    }

    if (unsubscribeMessages) {
        unsubscribeMessages();
        unsubscribeMessages = null;
    }

    selectedConversation = null;
    conversations = [];
    unreadCounts = {};

    closeMobileChat();
    renderConversations();

    if (!user) {
        conversationList.textContent =
            "Please login or continue as guest.";

        conversationCount.textContent =
            "0 conversations";

        showEmptyChat();
        return;
    }

    const conversationsQuery = query(
        collection(db, "conversations"),
        where("participantIds", "array-contains", user.uid)
    );

    unsubscribeConversations = onSnapshot(
        conversationsQuery,

        snapshot => {
            conversations = snapshot.docs.map(document => ({
                id: document.id,
                ...document.data()
            }));

            conversations.sort((a, b) =>
                (b.updatedAt?.toMillis?.() || 0) -
                (a.updatedAt?.toMillis?.() || 0)
            );

            renderConversations();

            /* Check whether selected conversation still exists */

            if (
                selectedConversation &&
                !getVisibleConversations().some(
                    item => item.id === selectedConversation
                )
            ) {
                selectedConversation = null;

                if (unsubscribeMessages) {
                    unsubscribeMessages();
                    unsubscribeMessages = null;
                }

                closeMobileChat();
                showEmptyChat();

                return;
            }

            /* Update active chat if its status changes */

            if (selectedConversation) {
                syncActiveChatStatus();
            }
        },

        error => {
            console.error(
                "FIRESTORE ERROR:",
                error.code,
                error.message
            );

            conversationList.textContent =
                "Could not load conversations.";
        }
    );
});
