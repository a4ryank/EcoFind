
import { auth } from "./firebase.js";

import {
    onAuthStateChanged,
    signInAnonymously,
    signInWithEmailAndPassword,
    createUserWithEmailAndPassword,
    updateProfile,
    signOut,
    sendEmailVerification,
    GoogleAuthProvider,
    signInWithPopup
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";


/* =========================
   HELPERS
========================= */

function showStatus(element, message, type = "error") {
    if (!element) return;

    element.textContent = message;
    element.className = `auth-status ${type}`;
}

function getAuthError(error) {

    const messages = {
        "auth/invalid-email": "Please enter a valid email address.",
        "auth/invalid-credential": "Incorrect email or password.",
        "auth/user-not-found": "No account found with this email.",
        "auth/wrong-password": "Incorrect password.",
        "auth/email-already-in-use": "This email is already registered.",
        "auth/weak-password": "Please choose a stronger password.",
        "auth/popup-closed-by-user": "Google sign-in was cancelled.",
        "auth/popup-blocked": "Your browser blocked the Google sign-in popup.",
        "auth/unauthorized-domain": "This website domain is not authorized in Firebase.",
        "auth/operation-not-allowed": "This sign-in method is not enabled in Firebase.",
        "auth/too-many-requests": "Too many attempts. Firebase has temporarily restricted sign-in. Please wait before trying again.",
        "auth/network-request-failed": "Network error. Check your internet connection."
    };

    return messages[error.code] || "Something went wrong. Please try again.";
}


/* =========================
   PASSWORD VISIBILITY
========================= */

document.querySelectorAll(".password-toggle").forEach(button => {

    button.addEventListener("click", () => {

        const wrapper = button.closest(".password-field");
        const input = wrapper?.querySelector("input");

        if (!input) return;

        const showing = input.type === "password";

        input.type = showing ? "text" : "password";

        const eyeOn = button.querySelector(".eye-on");
        const eyeOff = button.querySelector(".eye-off");

        if (eyeOn) {
            eyeOn.style.display = showing ? "none" : "block";
        }

        if (eyeOff) {
            eyeOff.style.display = showing ? "block" : "none";
        }

        button.setAttribute(
            "aria-label",
            showing ? "Hide password" : "Show password"
        );

    });

});


/* =========================
   AUTH STATE
========================= */

onAuthStateChanged(auth, user => {

    const loginBtn = document.querySelector(".login-btn");
    const guestBtn = document.getElementById("guest-btn");
    const userNav = document.getElementById("user-nav");

    const heroAuthButtons = document.getElementById("hero-auth-buttons");
    const heroReportButtons = document.getElementById("hero-report-buttons");

    if (loginBtn) {
        loginBtn.style.display = user ? "none" : "inline-block";
    }

    if (guestBtn) {
        guestBtn.style.display = user ? "none" : "inline-block";
    }

    if (userNav) {
        userNav.style.display = user ? "flex" : "none";
        userNav.style.visibility = "visible";
    }

    if (heroAuthButtons) {
        heroAuthButtons.style.display = user ? "none" : "flex";
    }

    if (heroReportButtons) {
        heroReportButtons.style.display = user ? "flex" : "none";
    }


    /* PROFILE INFORMATION */

    const profileName = document.getElementById("profile-name");
    const profileStatus = document.getElementById("profile-status");
    const guestId = document.getElementById("guest-id");
    const profilePromo = document.getElementById("profile-promo");

    if (profileName && user) {

        const isGuest = user.isAnonymous;

        profileName.textContent =
            user.displayName || (isGuest ? "Guest User" : "EcoFind User");

        if (profileStatus) {
            profileStatus.textContent =
                isGuest ? "Guest Account" : "Registered Account";
        }

        if (guestId) {
            guestId.textContent = isGuest
                ? "Guest ID: GF-" + user.uid.slice(0, 8).toUpperCase()
                : "EcoFind Member";
        }

        if (profilePromo) {
            profilePromo.style.display = isGuest ? "block" : "none";
        }
    }


    /* PROTECT PROFILE PAGE */

    if (profileName && !user) {
        window.location.href = "login.html";
    }

    document.documentElement.classList.add("auth-ready");

});


/* =========================
   GOOGLE SIGN-IN
========================= */

const googleProvider = new GoogleAuthProvider();

googleProvider.setCustomParameters({
    prompt: "select_account"
});

document.querySelectorAll(".google-auth-btn").forEach(button => {

    button.addEventListener("click", async () => {

        button.disabled = true;

        try {

            await signInWithPopup(auth, googleProvider);

            window.queueToast?.("Google sign-in successful!", "login");
            window.location.href = "index.html";

        } catch (error) {

            console.error("Google sign-in error:", error);

            window.showToast?.(getAuthError(error), "error");

            button.disabled = false;
        }

    });

});


/* =========================
   GUEST LOGIN
========================= */

const guestBtn = document.getElementById("guest-btn");

if (guestBtn) {

    guestBtn.addEventListener("click", async event => {

        event.preventDefault();
        guestBtn.disabled = true;

        try {

            await signInAnonymously(auth);

            window.queueToast?.("Guest account created successfully!", "guest");
            window.location.href = "index.html";

        } catch (error) {

            console.error("Guest login error:", error);

            window.showToast?.(getAuthError(error), "error");

            guestBtn.disabled = false;
        }

    });

}


/* =========================
   EMAIL LOGIN
========================= */

const loginForm = document.getElementById("login-form");

if (loginForm) {

    loginForm.addEventListener("submit", async event => {

        event.preventDefault();

        const email = loginForm.querySelector('input[type="email"]')
            .value.trim().toLowerCase();

        const password = loginForm.querySelector('input[type="password"]')
            .value;

        const status = document.getElementById("login-status");
        const resendBtn = document.getElementById("resend-verification");

        const submitBtn = loginForm.querySelector('button[type="submit"]');

        if (submitBtn) submitBtn.disabled = true;

        if (resendBtn) resendBtn.hidden = true;

        showStatus(status, "");

        try {

            const result = await signInWithEmailAndPassword(
                auth,
                email,
                password
            );

            if (!result.user.emailVerified) {

                await signOut(auth);

                showStatus(
                    status,
                    "Please verify your email first. Check your inbox for the verification link."
                );

                if (resendBtn) {
                    resendBtn.hidden = false;
                }

                return;
            }

            window.queueToast?.("Welcome back! Logged in successfully.", "login");
            window.location.href = "index.html";

        } catch (error) {

            console.error("Email login error:", error);

            showStatus(status, getAuthError(error));

        } finally {

            if (submitBtn) submitBtn.disabled = false;

        }

    });

}


/* =========================
   RESEND VERIFICATION
========================= */

const resendBtn = document.getElementById("resend-verification");

if (resendBtn) {

    resendBtn.addEventListener("click", async () => {

        const email = document.querySelector(
            '#login-form input[type="email"]'
        )?.value.trim().toLowerCase();

        const password = document.querySelector(
            '#login-form input[type="password"]'
        )?.value;

        const status = document.getElementById("login-status");

        if (!email || !password) {
            showStatus(status, "Enter your email and password first.");
            return;
        }

        resendBtn.disabled = true;

        let signedIn = false;

        try {

            const result = await signInWithEmailAndPassword(
                auth,
                email,
                password
            );

            signedIn = true;

            if (result.user.emailVerified) {

                showStatus(
                    status,
                    "Your email is already verified. You can log in now.",
                    "success"
                );

            } else {

                await sendEmailVerification(result.user);

                showStatus(
                    status,
                    "A new verification link has been sent. Check your inbox.",
                    "success"
                );

            }

        } catch (error) {

            console.error("Resend verification error:", error);

            showStatus(status, getAuthError(error));

        } finally {

            if (signedIn) {
                try {
                    await signOut(auth);
                } catch (error) {
                    console.error("Sign out error:", error);
                }
            }

            resendBtn.disabled = false;

        }

    });

}


/* =========================
   SIGN UP
========================= */

const signupForm = document.getElementById("signup-form");

if (signupForm) {

    signupForm.addEventListener("submit", async event => {

        event.preventDefault();

        const name = document.getElementById("signup-name").value.trim();

        const email = document.getElementById("signup-email")
            .value.trim().toLowerCase();

        const password = document.getElementById("signup-password").value;
        const confirmPassword = document.getElementById("signup-confirm").value;

        const status = document.getElementById("signup-status");
        const submitBtn = signupForm.querySelector('button[type="submit"]');

        showStatus(status, "");

        if (!name) {
            showStatus(status, "Please enter your full name.");
            return;
        }

        if (password !== confirmPassword) {
            showStatus(status, "Passwords do not match.");
            return;
        }

        if (password.length < 8) {
            showStatus(status, "Password must be at least 8 characters.");
            return;
        }

        if (submitBtn) submitBtn.disabled = true;

        let createdUser = null;

        try {

            const result = await createUserWithEmailAndPassword(
                auth,
                email,
                password
            );

            createdUser = result.user;

            await updateProfile(createdUser, {
                displayName: name
            });

            // Verification email is sent during signup only.
            await sendEmailVerification(createdUser);

            await signOut(auth);

            showStatus(
                status,
                "Account created! Check your email and click the verification link before logging in.",
                "success"
            );

            signupForm.reset();

        } catch (error) {

            console.error("Signup error:", error);

            if (createdUser) {

                try {
                    await signOut(auth);
                } catch (signOutError) {
                    console.error("Signup cleanup error:", signOutError);
                }

                if (error.code === "auth/email-already-in-use") {
                    showStatus(status, getAuthError(error));
                } else {
                    showStatus(
                        status,
                        "Your account may have been created, but verification email could not be sent. Try logging in and use Resend verification."
                    );
                }

            } else {

                showStatus(status, getAuthError(error));

            }

        } finally {

            if (submitBtn) submitBtn.disabled = false;

        }

    });

}


/* =========================
   LOGOUT
========================= */

const logoutBtn = document.getElementById("logout-btn");

if (logoutBtn) {

    logoutBtn.addEventListener("click", async () => {

        if (!confirm("Are you sure you want to logout?")) return;

        try {

            await signOut(auth);

            window.location.href = "index.html";

        } catch (error) {

            console.error("Logout error:", error);

            window.showToast?.("Logout failed. Please try again.", "error");

        }

    });

}
