
import { initializeApp } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";
import { getStorage } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-storage.js";

const firebaseConfig = {
    apiKey: "AIzaSyByAaLqa-VNSyhHJo6VcyhaJfqzuaGtUI0",
    authDomain: "ecowithfind.firebaseapp.com",
    projectId: "ecowithfind",
    storageBucket: "ecowithfind.firebasestorage.app",
    messagingSenderId: "607533132013",
    appId: "1:607533132013:web:77e505035ab59f98c384e4"
};

const app = initializeApp(firebaseConfig);

const auth = getAuth(app);
const db = getFirestore(app);
const storage = getStorage(app);

console.log("EcoFind Firebase connected!");

export { app, auth, db, storage };
