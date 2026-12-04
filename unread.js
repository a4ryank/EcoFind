
import { auth, db } from "./firebase.js";

import {
    onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";

import {
    collection,
    query,
    where,
    onSnapshot
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";

const badge = document.getElementById("notification-badge");

let conversationUnsubscribers = {};
let unreadCounts = {};
let unsubscribeConversations = null;

function updateBadge() {
    const totalUnread = Object.values(unreadCounts)
        .reduce((total, count) => total + count, 0);

    if (badge) {
        badge.style.display = totalUnread > 0 ? "flex" : "none";
        badge.textContent = totalUnread > 99 ? "99+" : totalUnread;
    }

    window.dispatchEvent(
        new CustomEvent("ecofind-unread-updated", {
            detail: { ...unreadCounts }
        })
    );
}

function clearListeners() {
    Object.values(conversationUnsubscribers).forEach(unsubscribe => {
        unsubscribe();
    });

    conversationUnsubscribers = {};
    unreadCounts = {};

    if (unsubscribeConversations) {
        unsubscribeConversations();
        unsubscribeConversations = null;
    }

    updateBadge();
}

onAuthStateChanged(auth, user => {
    clearListeners();

    if (!user) return;

    const conversationsQuery = query(
        collection(db, "conversations"),
        where("participantIds", "array-contains", user.uid)
    );

    unsubscribeConversations = onSnapshot(
        conversationsQuery,
        snapshot => {
            const activeIds = new Set(
                snapshot.docs.map(document => document.id)
            );

            Object.keys(conversationUnsubscribers).forEach(id => {
                if (!activeIds.has(id)) {
                    conversationUnsubscribers[id]();
                    delete conversationUnsubscribers[id];
                    delete unreadCounts[id];
                }
            });

            snapshot.docs.forEach(conversationDoc => {
                const conversationId = conversationDoc.id;

                if (conversationUnsubscribers[conversationId]) return;

                const messagesQuery = query(
                    collection(db, "conversations", conversationId, "messages")
                );

                conversationUnsubscribers[conversationId] = onSnapshot(
                    messagesQuery,
                    messagesSnapshot => {
                        let count = 0;

                        messagesSnapshot.docs.forEach(messageDoc => {
                            const message = messageDoc.data();

                            if (
                                message.senderId !== user.uid &&
                                !(message.readBy || []).includes(user.uid)
                            ) {
                                count++;
                            }
                        });

                        unreadCounts[conversationId] = count;
                        updateBadge();
                    },
                    error => {
                        console.error("Unread message error:", error);
                    }
                );
            });

            updateBadge();
        },
        error => {
            console.error("Conversation listener error:", error);
        }
    );
});
