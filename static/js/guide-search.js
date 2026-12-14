const searchForm = document.getElementById("searchForm");
const results = document.getElementById("results");

// asks the server for the matching guides and shows them without reloading the page
async function runSearch() {
    const params = new URLSearchParams(new FormData(searchForm));
    const response = await fetch("/api/guides?" + params.toString());
    const data = await response.json();

    if (!response.ok) {
        showErrors(data.errors);
        return;
    }
    showGuides(data);
}

searchForm.addEventListener("submit", (event) => {
    event.preventDefault();
    runSearch();
});

// when you search on the home page you arrive here with ?text=... in the url
// then i put the text in the search field and search right away
const textFromHome = new URLSearchParams(window.location.search).get("text");
if (textFromHome) {
    document.getElementById("searchText").value = textFromHome;
    runSearch();
}

// shows the guides as a list inside the results div
function showGuides(guides) {
    results.innerHTML = "";
    if (guides.length === 0) {
        const message = document.createElement("p");
        message.textContent = "No guides found.";
        results.append(message);
        return;
    }

    const list = document.createElement("ul");
    list.className = "guide-grid";

    guides.forEach(guide => {
        list.append(makeGuideCard(guide));
    });

    results.append(list);
}

// makes one guide card with the same html as the cards in guideList.ejs
function makeGuideCard(guide) {
    const card = document.createElement("li");
    card.className = "guide-card";

    const badge = document.createElement("span");
    badge.className = "badge badge-" + guide.difficulty;
    badge.textContent = guide.difficulty;

    const link = document.createElement("a");
    link.className = "guide-card-title";
    link.href = "/guides/" + guide.id;
    link.textContent = guide.title;

    const info = document.createElement("p");
    info.className = "guide-card-info";
    info.textContent = guide.location + " · " + guide.durationMinutes + " min";

    const rating = document.createElement("p");
    rating.className = "guide-card-rating";
    if (guide.reviewCount === 0) {
        rating.textContent = "No reviews yet";
    } else {
        const fullStars = Math.round(guide.averageRating);
        const stars = document.createElement("span");
        stars.className = "stars";
        stars.textContent = "★".repeat(fullStars) + "☆".repeat(5 - fullStars);
        rating.append(stars, " " + guide.averageRating + " (" + guide.reviewCount + ")");
    }

    card.append(badge, link, info, rating);
    return card;
}

// shows the error messages that the server sent back
function showErrors(errors) {
    results.innerHTML = "";
    errors.forEach(error => {
        const message = document.createElement("p");
        message.textContent = error;
        message.className = "search-error";
        results.append(message);
    });
}