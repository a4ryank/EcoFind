import { auth, db } from "./firebase.js";

import {
    onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";

import {
    collection,
    query,
    where,
    onSnapshot,
    doc,
    getDoc,
    setDoc,
    serverTimestamp
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";


const container = document.getElementById("reports-container");

const pageType = window.location.pathname.includes("found-items")
    ? "found"
    : "lost";

let unsubscribeReports = null;


function showMessage(message) {
    container.innerHTML = "";

    const p = document.createElement("p");
    p.className = "empty-message";
    p.textContent = message;

    container.appendChild(p);
}


async function openConversation(report, reportId, currentUser, button) {

    if (!report.ownerId) {
        alert("This report has no owner information.");
        return;
    }

    if (report.ownerId === currentUser.uid) {
        return;
    }

    button.disabled = true;
    button.textContent = "Opening...";

    // One conversation per report and interested user
    const conversationId = `${reportId}_${currentUser.uid}`;

    const conversationRef = doc(db, "conversations", conversationId);

    try {
        const existingConversation = await getDoc(conversationRef);

        if (!existingConversation.exists()) {

            await setDoc(conversationRef, {
                reportId: reportId,
                reportTitle: report.title,
                reportType: report.type,
                ownerId: report.ownerId,
                requesterId: currentUser.uid,
                participantIds: [report.ownerId, currentUser.uid],
                lastMessage: "",
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp()
            });

        }

        window.location.href =
            `chat.html?conversation=${encodeURIComponent(conversationId)}`;

    } catch (error) {
        console.error("Conversation error:", error);
        alert("Could not open conversation: " + error.message);

        button.disabled = false;
        button.textContent =
            pageType === "lost" ? "I Found This" : "I Lost This";
    }
}


onAuthStateChanged(auth, (user) => {

    if (unsubscribeReports) {
        unsubscribeReports();
        unsubscribeReports = null;
    }

    if (!user) {
        showMessage("Please login or continue as guest to view reports.");
        return;
    }

    const reportsQuery = query(
        collection(db, "reports"),
        where("type", "==", pageType)
    );

    unsubscribeReports = onSnapshot(reportsQuery, (snapshot) => {

        container.innerHTML = "";

        if (snapshot.empty) {
            showMessage(
                pageType === "lost"
                    ? "No lost items reported yet."
                    : "No found items reported yet."
            );
            return;
        }

        const reports = snapshot.docs.map(reportDoc => ({
            id: reportDoc.id,
            ...reportDoc.data()
        }));

        reports.sort((a, b) => {
            const timeA = a.createdAt?.toMillis?.() || 0;
            const timeB = b.createdAt?.toMillis?.() || 0;
            return timeB - timeA;
        });

        reports.forEach((report) => {

            const card = document.createElement("div");
            card.className = "report-card";

            const title = document.createElement("h3");
            title.textContent = report.title || "Untitled Item";

            const description = document.createElement("p");
            description.textContent = report.description || "";

            const location = document.createElement("p");
            location.textContent = "📍 " + (report.location || "Location not provided");

            const date = document.createElement("p");
            date.textContent = "📅 " + (report.date || "");

            card.append(title, description, location, date);

            // Don't show the action button on your own report
            if (report.ownerId && report.ownerId !== user.uid) {

                const actionButton = document.createElement("button");

                actionButton.className = "report-action-btn";

                actionButton.textContent =
                    pageType === "lost" ? "I Found This" : "I Lost This";

                actionButton.addEventListener("click", () => {
                    openConversation(
                        report,
                        report.id,
                        user,
                        actionButton
                    );
                });

                card.appendChild(actionButton);
            }

            container.appendChild(card);

        });

    }, (error) => {
        console.error("Reports loading error:", error);
        showMessage("Could not load reports. Please try again.");
    });

});