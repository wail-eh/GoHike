const express = require("express");
const app = express();

app.set("view engine", "ejs");
app.use(express.static("static"));
app.use(express.urlencoded({ extended: false }));

const testUser = {
    username: "testuser",
    email: "test@example.com",
    firstName: "John",
    lastName: "Doe",
    gender: "male",
    birthday: "2002-05-10",
    followers: 10,
    following: 5
};

app.get("/", (req, res) => {
    res.render("home", {
        loggedIn: true
    });
});

app.get("/user/account", (req, res) => {
    res.render("account", {
        loggedIn: true,
        username: testUser.username, email: testUser.email, followers: testUser.followers, following: testUser.following, trailBuddies: 0
    });
});

function renderEditAccount(res, email = testUser.email, emailError = "") {
    res.render("editAccount", {
        loggedIn: true,
        username: testUser.username,
        email,
        emailError
    });
}

app.get("/user/account/edit", (req, res) => {
    renderEditAccount(res);
});

app.post("/user/account/edit", (req, res) => {
    const submittedEmail = req.body?.email;
    const email = typeof submittedEmail === "string" ? submittedEmail.trim().toLowerCase() : "";

    if (email.includes("\0") || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        renderEditAccount(res.status(400), email, "Please enter a valid email address.");
        return;
    }

    if (email === "taken@example.com") {
        renderEditAccount(res.status(409), email, "This email is already used by another account. Please use a different email address.");
        return;
    }

    testUser.email = email;
    res.redirect(303, "/user/account");
});

app.listen(5556, "127.0.0.1", () => {
    console.log("Preview running at http://localhost:5556");
});