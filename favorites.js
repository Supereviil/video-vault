(function ($, window, document) {
    "use strict";

    var STORAGE_KEY = "videoVault.favorites.v1";
    var MIN_YEAR = 1888;
    var catalog = window.videoVaultCatalog;

    function currentYear() {
        return new Date().getFullYear();
    }

    function normalizeTitle(title) {
        return title.trim().toLowerCase();
    }

    function sameMovie(first, second) {
        return first.year === second.year && normalizeTitle(first.title) === normalizeTitle(second.title);
    }

    function resolveArtwork(movie) {
        return Object.keys(catalog).find(function (id) {
            return sameMovie(catalog[id], movie);
        }) || null;
    }

    function validateFields(movie, genres) {
        if (typeof movie.title !== "string" || !movie.title.trim() || movie.title.length > 120) {
            return { field: "title", message: "Enter a movie title of 1 to 120 characters." };
        }
        if (!/^\d{4}$/.test(String(movie.year)) || movie.year < MIN_YEAR || movie.year > currentYear()) {
            return { field: "year", message: "Enter a four-digit release year from " + MIN_YEAR + " through " + currentYear() + "." };
        }
        if (genres.indexOf(movie.genre) === -1) {
            return { field: "genre", message: "Select a horror subgenre." };
        }
        if (!/^[1-5]$/.test(String(movie.rating))) {
            return { field: "rating", message: "Choose a whole-number rating from 1 to 5." };
        }
        if (typeof movie.notes !== "string" || movie.notes.length > 1000) {
            return { field: "notes", message: "Enter no more than 1000 characters of personal notes." };
        }
        return null;
    }

    function validRecord(movie, genres) {
        return movie && typeof movie === "object" &&
            typeof movie.id === "string" && movie.id.trim() &&
            typeof movie.year === "number" && typeof movie.rating === "number" &&
            typeof movie.createdAt === "string" && Number.isFinite(Date.parse(movie.createdAt)) &&
            typeof movie.updatedAt === "string" && Number.isFinite(Date.parse(movie.updatedAt)) &&
            (movie.catalogId === null || (typeof movie.catalogId === "string" &&
                Object.prototype.hasOwnProperty.call(catalog, movie.catalogId))) &&
            !validateFields(movie, genres);
    }

    function loadFavorites(genres) {
        var raw;
        try {
            raw = window.localStorage.getItem(STORAGE_KEY);
        } catch (error) {
            return { error: "Your favorites could not be read. Browser storage may be blocked." };
        }
        if (raw === null) {
            return { movies: [] };
        }

        // A damaged record blocks writes so other records in storage are preserved.
        var movies;
        try {
            movies = JSON.parse(raw);
        } catch (error) {
            return { error: "Saved favorites contain malformed JSON. The original data is still in browser storage." };
        }
        var ids = new Set();
        var titles = new Set();
        if (!Array.isArray(movies) || !movies.every(function (movie) {
            if (!validRecord(movie, genres) || ids.has(movie.id)) {
                return false;
            }
            var titleKey = movie.year + ":" + normalizeTitle(movie.title);
            if (titles.has(titleKey)) {
                return false;
            }
            ids.add(movie.id);
            titles.add(titleKey);
            return true;
        })) {
            return { error: "Saved favorites contain invalid records. The original data is still in browser storage." };
        }
        return { movies: movies };
    }

    function saveFavorites(movies) {
        try {
            window.localStorage.setItem(STORAGE_KEY, JSON.stringify(movies));
            return "";
        } catch (error) {
            return "Your changes could not be saved. Browser storage may be full or blocked.";
        }
    }

    function createId(movies) {
        var id;
        do {
            id = window.crypto && typeof window.crypto.randomUUID === "function"
                ? window.crypto.randomUUID()
                : "fav_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2);
        } while (movies.some(function (movie) { return movie.id === id; }));
        return id;
    }

    function updateSummary(movies) {
        var sum = 0;
        var fiveStar = 0;
        movies.forEach(function (movie) {
            sum += movie.rating;
            fiveStar += Number(movie.rating === 5);
        });
        $("#favorites-total").text(movies.length);
        $("#favorites-average").text(movies.length ? (sum / movies.length).toFixed(1) + " / 5" : "—");
        $("#favorites-five-star").text(fiveStar);
    }

    function buildCard(movie, index) {
        var artId = resolveArtwork(movie);
        var $card = $("<article>").addClass("favorite-card ui-body-a ui-block-" + "abc"[index % 3]);
        var $cover = $("<div>").addClass("favorite-cover");
        if (artId) {
            $cover.append($("<img>").attr({
                src: "images/" + catalog[artId].cover,
                alt: movie.title + " VHS cover",
                loading: "lazy"
            }));
        } else {
            $cover.addClass("favorite-placeholder").attr("aria-hidden", "true").append(
                $("<span>").addClass("favorite-cassette"),
                $("<strong>").text(movie.title),
                $("<span>").addClass("vault-metadata").text("VHS · " + movie.year)
            );
        }

        var $rating = $("<p>").addClass("favorite-stars").append(
            $("<span>").attr("aria-hidden", "true").text("★".repeat(movie.rating) + "☆".repeat(5 - movie.rating)),
            $("<span>").addClass("ui-hidden-accessible").text(movie.rating + " out of 5 stars")
        );
        $card.append(
            $cover,
            $("<h2>").text(movie.title),
            $("<p>").addClass("vault-metadata").text(movie.year + " · " + movie.genre),
            $rating
        );
        if (movie.notes) {
            $card.append($("<p>").addClass("favorite-notes").text(movie.notes));
        }

        return $card.append($("<div>").addClass("favorite-actions").append(
            $("<button>").attr({
                type: "button", "data-theme": "b", "data-icon": "edit", "data-id": movie.id,
                "aria-label": "Edit " + movie.title, "aria-controls": "favorite-editor-panel"
            }).addClass("js-edit-favorite").text("Edit"),
            $("<button>").attr({
                type: "button", "data-icon": "delete", "data-id": movie.id,
                "aria-label": "Remove " + movie.title
            }).addClass("js-remove-favorite").text("Remove")
        ));
    }

    $(document).one("pagecreate", "#favorites", function () {
        var $page = $(this);
        var $panel = $("#favorite-editor-panel");
        var $shell = $page.find(".shell");
        var $form = $("#favorite-form");
        var $genre = $("#favorite-genre");
        var $rating = $("#favorite-rating");
        var $status = $("#favorites-status");
        var $error = $("#favorites-error");
        var $toolbarAdd = $(".favorites-toolbar .js-add-favorite");
        var genres = $genre.find("option").map(function () { return this.value || null; }).get();
        var editingId = null;
        var opener = null;
        var handlePrefill = true;

        function render(result) {
            var movies = result.movies || [];
            var $grid = $("#favorites-grid").empty();
            $("#favorites-empty").prop("hidden", !!result.error || movies.length > 0);
            $error.text(result.error || "");
            updateSummary(movies);
            movies.forEach(function (movie, index) {
                $grid.append(buildCard(movie, index));
            });
            $grid.enhanceWithin();
        }

        function showFormFeedback(issue) {
            $form.find("[aria-invalid=true]").removeAttr("aria-invalid");
            $form.find(".is-invalid").removeClass("is-invalid");
            var $feedback = $("#favorite-form-feedback").text(issue ? issue.message : "");
            if (issue) {
                $feedback[0].scrollIntoView({ block: "nearest" });
            }
            if (issue && issue.field) {
                $form.find("[name='" + issue.field + "']")
                    .attr("aria-invalid", "true")
                    .closest(".field").addClass("is-invalid");
            }
        }

        function resetForm() {
            editingId = null;
            $form[0].reset();
            $("#favorite-year").attr("max", currentYear());
            $("#favorite-editor-heading").text("Add a Favorite");
            $("#favorite-submit").text("Save Favorite");
            showFormFeedback(null);
        }

        function refreshControls() {
            $genre.selectmenu("refresh");
            $rating.slider("refresh");
            $("#favorite-notes").trigger("input");
        }

        function openEditor(movie, id, trigger) {
            resetForm();
            editingId = id;
            opener = trigger;
            if (movie) {
                $("#favorite-title").val(movie.title);
                $("#favorite-year").val(movie.year);
                $genre.val(movie.genre);
            }
            if (id) {
                $rating.val(movie.rating);
                $("#favorite-notes").val(movie.notes);
                $("#favorite-editor-heading").text("Edit Favorite");
                $("#favorite-submit").text("Save Changes");
            }
            refreshControls();
            $panel.panel("open");
        }

        function showPageError(message) {
            $status.empty();
            $error.text(message);
        }

        function commit(movies, message) {
            var error = saveFavorites(movies);
            if (!error) {
                render({ movies: movies });
                $status.text(message);
            }
            return error;
        }

        function saveEntry(event) {
            event.preventDefault();
            var values = {
                title: $("#favorite-title").val().trim(),
                year: $("#favorite-year").val(),
                genre: $genre.val(),
                rating: $rating.val(),
                notes: $("#favorite-notes").val().trim()
            };
            var issue = validateFields(values, genres);
            if (issue) {
                showFormFeedback(issue);
                return;
            }

            // Read again before writing so changes from another page are included.
            var loaded = loadFavorites(genres);
            if (loaded.error) {
                showFormFeedback({ message: loaded.error });
                return;
            }
            var movies = loaded.movies;
            var index = movies.findIndex(function (movie) { return movie.id === editingId; });
            if (editingId && index === -1) {
                showFormFeedback({ message: "This favorite is no longer on your shelf." });
                return;
            }

            values.year = Number(values.year);
            values.rating = Number(values.rating);
            if (movies.some(function (movie) {
                return movie.id !== editingId && sameMovie(movie, values);
            })) {
                showFormFeedback({ field: "title", message: "That movie and release year are already on your favorites shelf." });
                return;
            }

            var now = new Date().toISOString();
            values.id = editingId || createId(movies);
            values.catalogId = resolveArtwork(values);
            values.createdAt = editingId ? movies[index].createdAt : now;
            values.updatedAt = now;
            var action = editingId ? "Updated " : "Added ";
            if (editingId) {
                movies[index] = values;
            } else {
                movies.push(values);
            }

            var error = commit(movies, action + values.title + " (" + values.year + ").");
            if (error) {
                showFormFeedback({ message: error });
                return;
            }
            resetForm();
            refreshControls();
            $panel.panel("close");
        }

        function removeEntry(id) {
            var loaded = loadFavorites(genres);
            var movie = loaded.movies && loaded.movies.find(function (entry) { return entry.id === id; });
            if (!movie) {
                showPageError(loaded.error || "This favorite is no longer on your shelf.");
                return;
            }
            if (!window.confirm("Remove \"" + movie.title + "\" (" + movie.year + ") from your favorites?")) {
                return;
            }

            // Confirmation can leave enough time for another tab to update storage.
            loaded = loadFavorites(genres);
            if (loaded.error) {
                showPageError(loaded.error);
                return;
            }
            if (!loaded.movies.some(function (entry) { return entry.id === id; })) {
                render(loaded);
                showPageError("This favorite is no longer on your shelf.");
                return;
            }
            var error = commit(loaded.movies.filter(function (entry) {
                return entry.id !== id;
            }), "Removed " + movie.title + " (" + movie.year + ").");
            if (error) {
                showPageError(error);
            } else {
                $toolbarAdd.focus();
            }
        }

        $page.on("click", ".js-add-favorite", function () {
            openEditor(null, null, this);
        }).on("click", ".js-edit-favorite", function () {
            var id = $(this).attr("data-id");
            var loaded = loadFavorites(genres);
            var movie = loaded.movies && loaded.movies.find(function (entry) { return entry.id === id; });
            if (movie) {
                openEditor(movie, id, this);
            } else {
                showPageError(loaded.error || "This favorite is no longer on your shelf.");
            }
        }).on("click", ".js-remove-favorite", function () {
            removeEntry($(this).attr("data-id"));
        });

        $form.on("submit", saveEntry);
        $panel.on("panelopen", function () {
            // Disable the page behind the editor while a draft is open.
            $shell.attr("inert", "");
            // Focus the heading without automatically opening the mobile keyboard.
            $("#favorite-editor-heading").attr("tabindex", "-1")[0].focus();
        }).on("panelclose", function () {
            $shell.removeAttr("inert");
            if (opener && $.contains(document, opener) && $(opener).is(":visible")) {
                opener.focus();
            } else {
                $toolbarAdd.focus();
            }
        });

        $("#favorites-back").on("click", function (event) {
            if (document.referrer && new URL(document.referrer).origin === window.location.origin &&
                    window.history.length > 1) {
                event.preventDefault();
                window.history.back();
            }
        });

        $page.on("pageshow", function () {
            render(loadFavorites(genres));
            if (handlePrefill) {
                handlePrefill = false;
                var id = new URLSearchParams(window.location.search).get("movie");
                if (Object.prototype.hasOwnProperty.call(catalog, id)) {
                    openEditor(catalog[id], null, $toolbarAdd[0]);
                }
            }
        });

        $(window).on("storage pageshow", function (event) {
            var original = event.originalEvent;
            if (original && ((event.type === "storage" && (original.key === STORAGE_KEY || original.key === null)) ||
                    (event.type === "pageshow" && original.persisted))) {
                render(loadFavorites(genres));
            }
        });
    });
}(jQuery, window, document));
