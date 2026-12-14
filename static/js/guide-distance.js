const distanceButton = document.getElementById("distanceButton");
const distanceText = document.getElementById("distanceText");

// calculates the distance in km between two points on the earth
// i used the haversine formula from https://www.movable-type.co.uk/scripts/latlong.html
function distanceInKm(lat1, lon1, lat2, lon2) {
    const earthRadius = 6371;
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;

    const a = Math.sin(dLat / 2) * Math.sin(dLat / 2)
        + Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180)
        * Math.sin(dLon / 2) * Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

    return earthRadius * c;
}

// runs when the browser found the position of the user
function showDistance(position) {
    const km = distanceInKm(position.coords.latitude, position.coords.longitude,
        guidePlace.latitude, guidePlace.longitude);

    if (km < 1) {
        distanceText.textContent = "This hike is less than 1 km from you.";
    } else {
        distanceText.textContent = "This hike is about " + Math.round(km) + " km from you.";
    }
}

// runs when the browser could not get the position
function showLocationError(error) {
    if (error.code === error.PERMISSION_DENIED) {
        distanceText.textContent = "You did not allow the site to use your location.";
    } else {
        distanceText.textContent = "Your location could not be found.";
    }
}

// when the user clicks the button the browser asks if the site can use their location
distanceButton.addEventListener("click", () => {
    if (!navigator.geolocation) {
        distanceText.textContent = "Your browser does not support geolocation.";
        return;
    }
    if (guidePlace === null) {
        distanceText.textContent = "The location of this hike was not found.";
        return;
    }

    distanceText.textContent = "Looking for your location...";
    navigator.geolocation.getCurrentPosition(showDistance, showLocationError);
});