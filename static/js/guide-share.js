// fills the share links with the address and the title of this guide page
const pageUrl = encodeURIComponent(window.location.href);
const pageTitle = encodeURIComponent(document.title);

document.getElementById("shareFacebook").href = "https://www.facebook.com/sharer/sharer.php?u=" + pageUrl;
document.getElementById("shareX").href = "https://twitter.com/intent/tweet?url=" + pageUrl + "&text=" + pageTitle;
document.getElementById("shareWhatsapp").href = "https://wa.me/?text=" + pageTitle + "%20" + pageUrl;