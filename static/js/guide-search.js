const searchForm = document.getElementById("searchForm");
const results = document.getElementById("results");

// runs when the user clicks search
// it asks the server for the matching guides and shows them without reloading the page
searchForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const params = new URLSearchParams(new FormData(searchForm));
    const response = await fetch("/guides/search?" + params.toString());
    const data = await response.json();

    if (!response.ok) {
        showErrors(data.errors);
        return;
    }
    showGuides(data);
});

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

    guides.forEach(guide => {
        const item = document.createElement("li");

        const link = document.createElement("a");
        link.href = "/guides/" + guide.id;
        link.textContent = guide.title;

        let rating = "no reviews yet";
        if (guide.reviewCount > 0) {
            rating = guide.averageRating + " / 5 (" + guide.reviewCount + " reviews)";
        }

        const info = document.createElement("p");
        info.innerText = "Location: " + guide.location
            + "\nDifficulty: " + guide.difficulty
            + "\nEstimated duration: " + guide.durationMinutes + " minutes"
            + "\nRating: " + rating;

        item.append(link, info);
        list.append(item);
    });

    results.append(list);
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