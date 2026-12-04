
import { auth, db } from "./firebase.js";

import {
    onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";

import {
    addDoc,
    collection,
    serverTimestamp
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";


const reportForm = document.getElementById("report-form");

const params = new URLSearchParams(window.location.search);
const reportType = params.get("type");

if (reportType !== "lost" && reportType !== "found") {
    alert("Please select Lost or Found from the homepage.");
    window.location.href = "index.html";
}

const formTitle = document.getElementById("form-title");

if (formTitle) {
    formTitle.textContent =
        reportType === "lost" ? "Report a Lost Item" : "Report a Found Item";
}


// Wait for Firebase authentication
const authReady = new Promise((resolve) => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
        unsubscribe();
        resolve(user);
    });
});


if (reportForm) {

    reportForm.addEventListener("submit", async (event) => {
        event.preventDefault();

        const user = await authReady;

        if (!user) {
            window.showToast?.("Please login or continue as guest first.", "error");
            return;
        }

        const submitButton = reportForm.querySelector(
            'button[type="submit"]'
        );

        submitButton.disabled = true;
        submitButton.textContent = "Submitting...";

        const report = {
            type: reportType,
            title: document.getElementById("item-name").value.trim(),
            description: document.getElementById("description").value.trim(),
            location: document.getElementById("location").value.trim(),
            date: document.getElementById("date").value,
            ownerId: user.uid,
            createdAt: serverTimestamp()
        };

        try {

            await addDoc(collection(db, "reports"), report);

            window.queueToast?.(
                reportType === "lost"
                    ? "Thank you for reporting a lost item!"
                    : "Thank you for reporting a found item!",
                reportType
            );

            window.location.href =
                reportType === "lost" ? "lost-items.html" : "found-items.html";

        } catch (error) {

            console.error(error);

            window.showToast?.(
                "Could not submit report. Please try again.",
                "error"
            );

            submitButton.disabled = false;
            submitButton.textContent = "Submit Report";
        }
    });
}
