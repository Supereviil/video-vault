(function () {
    "use strict";

    var id = new URLSearchParams(window.location.search).get("movie");
    var catalog = window.videoVaultCatalog;

    // Keep the original, static Jason Lives view for direct and unknown URLs.
    if (id === "jason-lives" || !Object.prototype.hasOwnProperty.call(catalog, id)) {
        return;
    }

    var movie = catalog[id];
    var cover = document.getElementById("spotlight-cover");
    cover.src = "images/" + movie.cover;
    cover.alt = movie.title + " VHS cover";

    document.title = "The Video Vault | " + movie.title;
    document.getElementById("spotlight-title").textContent = movie.title;
    document.getElementById("spotlight-summary").textContent = movie.description;
    document.getElementById("spotlight-year").textContent = movie.year;
    document.getElementById("spotlight-director").textContent = movie.director;
    document.getElementById("spotlight-genre").textContent = movie.genre;
    document.getElementById("spotlight-notes-title").textContent = "Film Notes";
    document.getElementById("spotlight-notes").textContent = movie.commentary;
    document.getElementById("spotlight-jason-notes").hidden = true;
}());
