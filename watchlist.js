/*
    The Video Vault · Personal Watchlist
    Persists movies with localStorage under videoVault.watchlist.v1.
    User-provided text is always inserted with .text() / .textContent.
*/
(function ($, window, document) {
    "use strict";

    var STORAGE_KEY = "videoVault.watchlist.v1";
    var MIN_YEAR = 1888;
    var ALLOWED_PRIORITIES = ["low", "normal", "high"];
    var ALLOWED_GENRES = [
        "Slasher",
        "Zombie Horror",
        "Body Horror",
        "Supernatural Horror",
        "Creature Feature",
        "Horror Comedy",
        "Anthology Horror",
        "Vampire Horror",
        "Psychological Horror",
        "Science Fiction Horror",
        "Other"
    ];

    var editingId = null;
    var editingCreatedAt = null;
    var keepEditMode = false;
    var handlersBound = false;
    var pendingFeedback = "";

    /* ------------------------------------------------------------------ */
    /* Storage helpers                                                     */
    /* ------------------------------------------------------------------ */

    function isStorageAvailable() {
        var probe = "__vault_watchlist_probe__";

        try {
            window.localStorage.setItem(probe, "1");
            window.localStorage.removeItem(probe);
            return true;
        } catch (error) {
            return false;
        }
    }

    function createId() {
        return "wl_" + Date.now().toString(36) + "_" +
            Math.random().toString(36).slice(2, 10);
    }

    function currentYear() {
        return new Date().getFullYear();
    }

    function normalizeMovie(raw) {
        if (!raw || typeof raw !== "object") {
            return null;
        }

        var title = typeof raw.title === "string" ? $.trim(raw.title) : "";
        var year = Number(raw.year);
        var genre = typeof raw.genre === "string" ? raw.genre : "";
        var priority = typeof raw.priority === "string"
            ? raw.priority.toLowerCase()
            : "";
        var notes = typeof raw.notes === "string" ? raw.notes : "";
        var id = typeof raw.id === "string" && raw.id ? raw.id : null;

        if (!id || !title || !/^\d{4}$/.test(String(raw.year)) ||
                year < MIN_YEAR || year > currentYear()) {
            return null;
        }

        if ($.inArray(genre, ALLOWED_GENRES) === -1) {
            return null;
        }

        if ($.inArray(priority, ALLOWED_PRIORITIES) === -1) {
            return null;
        }

        return {
            id: id,
            title: title,
            year: year,
            genre: genre,
            priority: priority,
            notes: notes.slice(0, 1000),
            watched: !!raw.watched,
            createdAt: typeof raw.createdAt === "string" && raw.createdAt
                ? raw.createdAt
                : new Date().toISOString(),
            updatedAt: typeof raw.updatedAt === "string" && raw.updatedAt
                ? raw.updatedAt
                : new Date().toISOString()
        };
    }

    function loadWatchlist() {
        var raw;
        var parsed;
        var movies = [];
        var i;
        var movie;

        if (!isStorageAvailable()) {
            return {
                ok: false,
                movies: [],
                error: "Local storage is unavailable in this browser, so your watchlist cannot be loaded or saved."
            };
        }

        try {
            raw = window.localStorage.getItem(STORAGE_KEY);
        } catch (readError) {
            return {
                ok: false,
                movies: [],
                error: "Unable to read your watchlist from local storage."
            };
        }

        if (raw === null || raw === "") {
            return { ok: true, movies: [], error: null };
        }

        try {
            parsed = JSON.parse(raw);
        } catch (parseError) {
            return {
                ok: false,
                movies: [],
                error: "Saved watchlist data is damaged and was not overwritten. Clear this site's watchlist data only if you want to start over."
            };
        }

        if (!$.isArray(parsed)) {
            return {
                ok: false,
                movies: [],
                error: "Saved watchlist data has an unexpected format and was not overwritten."
            };
        }

        for (i = 0; i < parsed.length; i += 1) {
            movie = normalizeMovie(parsed[i]);
            if (movie) {
                movies.push(movie);
            }
        }

        return { ok: true, movies: movies, error: null };
    }

    function saveWatchlist(movies) {
        if (!isStorageAvailable()) {
            return {
                ok: false,
                error: "Local storage is unavailable in this browser, so changes could not be saved."
            };
        }

        try {
            window.localStorage.setItem(STORAGE_KEY, JSON.stringify(movies));
            return { ok: true, error: null };
        } catch (writeError) {
            return {
                ok: false,
                error: "Unable to save your watchlist. Storage may be full or blocked."
            };
        }
    }

    /* ------------------------------------------------------------------ */
    /* Validation                                                          */
    /* ------------------------------------------------------------------ */

    function validateMovieData(data, excludeId) {
        var errors = [];
        var title = typeof data.title === "string" ? $.trim(data.title) : "";
        var yearText = data.yearText;
        var year = Number(yearText);
        var genre = data.genre;
        var priority = data.priority;
        var notes = typeof data.notes === "string" ? data.notes : "";
        var loaded;
        var i;
        var existing;
        var maxYear = currentYear();

        if (!title) {
            errors.push({ field: "title", message: "Enter a movie title." });
        } else if (title.length > 120) {
            errors.push({
                field: "title",
                message: "Movie title must be 120 characters or fewer."
            });
        }

        if (!yearText) {
            errors.push({ field: "year", message: "Enter a release year." });
        } else if (!/^\d{4}$/.test(yearText) || year < MIN_YEAR || year > maxYear) {
            errors.push({
                field: "year",
                message: "Enter a reasonable four-digit release year from " +
                    MIN_YEAR + " through " + maxYear + "."
            });
        }

        if (!genre || $.inArray(genre, ALLOWED_GENRES) === -1) {
            errors.push({
                field: "genre",
                message: "Select a horror subgenre."
            });
        }

        if (!priority || $.inArray(priority, ALLOWED_PRIORITIES) === -1) {
            errors.push({
                field: "priority",
                message: "Choose a watch priority."
            });
        }

        if (notes.length > 1000) {
            errors.push({
                field: "notes",
                message: "Personal notes must be 1000 characters or fewer."
            });
        }

        if (!errors.length) {
            loaded = loadWatchlist();
            if (!loaded.ok) {
                errors.push({ field: null, message: loaded.error });
            } else {
                for (i = 0; i < loaded.movies.length; i += 1) {
                    existing = loaded.movies[i];
                    if (excludeId && existing.id === excludeId) {
                        continue;
                    }
                    if (existing.title.toLowerCase() === title.toLowerCase() &&
                            existing.year === year) {
                        errors.push({
                            field: "title",
                            message: "That movie is already on your watchlist."
                        });
                        break;
                    }
                }
            }
        }

        return {
            valid: errors.length === 0,
            errors: errors,
            movie: {
                title: title,
                year: year,
                genre: genre,
                priority: priority,
                notes: $.trim(notes).slice(0, 1000),
                watched: !!data.watched
            }
        };
    }

    /* ------------------------------------------------------------------ */
    /* CRUD                                                                */
    /* ------------------------------------------------------------------ */

    function addMovie(movieData) {
        var loaded = loadWatchlist();
        var now;
        var movie;
        var saved;

        if (!loaded.ok) {
            return { ok: false, error: loaded.error, movie: null };
        }

        now = new Date().toISOString();
        movie = {
            id: createId(),
            title: movieData.title,
            year: movieData.year,
            genre: movieData.genre,
            priority: movieData.priority,
            notes: movieData.notes,
            watched: !!movieData.watched,
            createdAt: now,
            updatedAt: now
        };

        loaded.movies.push(movie);
        saved = saveWatchlist(loaded.movies);

        if (!saved.ok) {
            return { ok: false, error: saved.error, movie: null };
        }

        return { ok: true, error: null, movie: movie };
    }

    function updateMovie(id, movieData, createdAt) {
        var loaded = loadWatchlist();
        var i;
        var found = false;
        var saved;

        if (!loaded.ok) {
            return { ok: false, error: loaded.error, movie: null };
        }

        for (i = 0; i < loaded.movies.length; i += 1) {
            if (loaded.movies[i].id === id) {
                loaded.movies[i] = {
                    id: id,
                    title: movieData.title,
                    year: movieData.year,
                    genre: movieData.genre,
                    priority: movieData.priority,
                    notes: movieData.notes,
                    watched: !!movieData.watched,
                    createdAt: createdAt || loaded.movies[i].createdAt,
                    updatedAt: new Date().toISOString()
                };
                found = loaded.movies[i];
                break;
            }
        }

        if (!found) {
            return {
                ok: false,
                error: "That watchlist entry could not be found.",
                movie: null
            };
        }

        saved = saveWatchlist(loaded.movies);
        if (!saved.ok) {
            return { ok: false, error: saved.error, movie: null };
        }

        return { ok: true, error: null, movie: found };
    }

    function deleteMovie(id) {
        var loaded = loadWatchlist();
        var next;
        var saved;

        if (!loaded.ok) {
            return { ok: false, error: loaded.error };
        }

        next = $.grep(loaded.movies, function (movie) {
            return movie.id !== id;
        });

        if (next.length === loaded.movies.length) {
            return {
                ok: false,
                error: "That watchlist entry could not be found."
            };
        }

        saved = saveWatchlist(next);
        if (!saved.ok) {
            return { ok: false, error: saved.error };
        }

        return { ok: true, error: null };
    }

    function toggleWatched(id) {
        var loaded = loadWatchlist();
        var i;
        var movie = null;
        var saved;

        if (!loaded.ok) {
            return { ok: false, error: loaded.error, movie: null };
        }

        for (i = 0; i < loaded.movies.length; i += 1) {
            if (loaded.movies[i].id === id) {
                loaded.movies[i].watched = !loaded.movies[i].watched;
                loaded.movies[i].updatedAt = new Date().toISOString();
                movie = loaded.movies[i];
                break;
            }
        }

        if (!movie) {
            return {
                ok: false,
                error: "That watchlist entry could not be found.",
                movie: null
            };
        }

        saved = saveWatchlist(loaded.movies);
        if (!saved.ok) {
            return { ok: false, error: saved.error, movie: null };
        }

        return { ok: true, error: null, movie: movie };
    }

    /* ------------------------------------------------------------------ */
    /* Display helpers                                                     */
    /* ------------------------------------------------------------------ */

    function priorityLabel(priority) {
        if (priority === "high") {
            return "High";
        }
        if (priority === "low") {
            return "Low";
        }
        return "Normal";
    }

    function statusLabel(watched) {
        return watched ? "Watched" : "Not Seen";
    }

    function listIcon(movie) {
        if (movie.watched) {
            return "check";
        }
        if (movie.priority === "high") {
            return "star";
        }
        return "clock";
    }

    function buildFilterText(movie) {
        return [
            movie.title,
            String(movie.year),
            movie.genre,
            priorityLabel(movie.priority),
            statusLabel(movie.watched),
            movie.notes || ""
        ].join(" ");
    }

    function sortMovies(movies) {
        return movies.slice().sort(function (a, b) {
            var titleCompare = a.title.toLowerCase().localeCompare(b.title.toLowerCase());
            if (titleCompare !== 0) {
                return titleCompare;
            }
            return a.year - b.year;
        });
    }

    function updateSummary(movies) {
        var watched = 0;
        var i;

        for (i = 0; i < movies.length; i += 1) {
            if (movies[i].watched) {
                watched += 1;
            }
        }

        $("#stat-total").text(String(movies.length));
        $("#stat-watched").text(String(watched));
        $("#stat-unwatched").text(String(movies.length - watched));
    }

    function showWatchlistFeedback(message, isError) {
        var $feedback = $("#watchlist-feedback");

        $feedback
            .toggleClass("success", !isError)
            .toggleClass("error", !!isError)
            .text(message || "");
    }

    function showFormFeedback(errors) {
        var $feedback = $("#watchlist-form-feedback");
        var $list;
        var i;

        clearFieldErrors();

        if (!errors || !errors.length) {
            $feedback.empty();
            return;
        }

        $list = $("<ul></ul>");
        for (i = 0; i < errors.length; i += 1) {
            $list.append($("<li></li>").text(errors[i].message));
            markFieldInvalid(errors[i].field);
        }
        $feedback.empty().append($list);
    }

    function clearFieldErrors() {
        $("#watchlist-form .field").removeClass("is-invalid");
        $("#wl-movie-title, #wl-release-year, #wl-subgenre")
            .attr("aria-invalid", "false");
    }

    function markFieldInvalid(field) {
        if (field === "title") {
            $("#wl-title-field").addClass("is-invalid");
            $("#wl-movie-title").attr("aria-invalid", "true");
        } else if (field === "year") {
            $("#wl-year-field").addClass("is-invalid");
            $("#wl-release-year").attr("aria-invalid", "true");
        } else if (field === "genre") {
            $("#wl-genre-field").addClass("is-invalid");
            $("#wl-subgenre").attr("aria-invalid", "true");
        } else if (field === "priority") {
            $("#wl-priority-field").addClass("is-invalid");
        } else if (field === "notes") {
            $("#wl-notes-field").addClass("is-invalid");
        }
    }

    function refreshFormControls() {
        var $genre = $("#wl-subgenre");
        var $radios = $("#watchlist-form input[type='radio']");
        var $checkbox = $("#wl-already-watched");

        if ($genre.data("mobile-selectmenu")) {
            $genre.selectmenu("refresh", true);
        }

        // The add page can still be unenhanced on the first navigation.
        $radios.filter(function () {
            return $(this).data("mobile-checkboxradio");
        }).checkboxradio("refresh");

        if ($checkbox.data("mobile-checkboxradio")) {
            $checkbox.checkboxradio("refresh");
        }

        $("#watchlist-form").find("input, textarea").trigger("change");
    }

    function resetForm() {
        var form = document.getElementById("watchlist-form");

        editingId = null;
        editingCreatedAt = null;

        if (form) {
            form.reset();
        }

        $("#movie-id").val("");
        $("#priority-normal").prop("checked", true);
        $("#priority-low, #priority-high").prop("checked", false);
        $("#wl-already-watched").prop("checked", false);
        $("#watchlist-form-heading").text("Add to Watchlist");
        $("#watchlist-submit").text("Add to Watchlist");
        $("#add-to-watchlist").jqmData("title", "The Video Vault | Add to Watchlist");
        document.title = "The Video Vault | Add to Watchlist";
        showFormFeedback([]);
        refreshFormControls();
    }

    function enterAddMode() {
        resetForm();
    }

    function enterEditMode(movie) {
        editingId = movie.id;
        editingCreatedAt = movie.createdAt;
        keepEditMode = true;

        $("#movie-id").val(movie.id);
        $("#wl-movie-title").val(movie.title);
        $("#wl-release-year").val(String(movie.year));
        $("#wl-subgenre").val(movie.genre);
        $("#wl-notes").val(movie.notes || "");
        $("#wl-already-watched").prop("checked", !!movie.watched);

        $("#priority-low").prop("checked", movie.priority === "low");
        $("#priority-normal").prop("checked", movie.priority === "normal");
        $("#priority-high").prop("checked", movie.priority === "high");

        $("#watchlist-form-heading").text("Edit Watchlist Entry");
        $("#watchlist-submit").text("Save Changes");
        $("#add-to-watchlist").jqmData("title", "The Video Vault | Edit Watchlist Entry");
        document.title = "The Video Vault | Edit Watchlist Entry";
        showFormFeedback([]);
        refreshFormControls();
    }

    function findMovieById(id) {
        var loaded = loadWatchlist();
        var i;

        if (!loaded.ok) {
            return { ok: false, error: loaded.error, movie: null };
        }

        for (i = 0; i < loaded.movies.length; i += 1) {
            if (loaded.movies[i].id === id) {
                return { ok: true, error: null, movie: loaded.movies[i] };
            }
        }

        return {
            ok: false,
            error: "That watchlist entry could not be found.",
            movie: null
        };
    }

    function preserveFilterValue($list) {
        var $input = $list.prev(".ui-filterable").find("input");
        if ($input.length) {
            return $input.val() || "";
        }
        return "";
    }

    function restoreFilterValue($list, value) {
        var $input = $list.prev(".ui-filterable").find("input");

        if ($input.length) {
            $input.val(value).trigger("change");
        }
    }

    function buildMovieItem(movie) {
        var icon = listIcon(movie);
        var status = statusLabel(movie.watched);
        var priority = priorityLabel(movie.priority);
        var toggleLabel = movie.watched ? "Mark Unwatched" : "Mark Watched";
        var toggleIcon = movie.watched ? "recycle" : "check";
        var iconLabel = movie.watched
            ? "Watched"
            : (movie.priority === "high" ? "High priority" : "Queued");

        /*
            Static list items hold custom controls. Status uses a real
            jQuery Mobile button with data-icon (check / star / clock) so
            the icon is actually rendered, not a no-op attribute on plain text.
            Action controls are sibling buttons — never nested links.
        */
        var $li = $("<li></li>")
            .attr("data-icon", "false")
            .attr("data-filtertext", buildFilterText(movie))
            .attr("data-movie-id", movie.id)
            .addClass("watchlist-item");

        var $entry = $("<div></div>").addClass("watchlist-entry");

        var $iconBtn = $("<a></a>")
            .attr("href", "#")
            .attr("data-role", "button")
            .attr("data-theme", movie.watched ? "c" : "a")
            .attr("data-icon", icon)
            .attr("data-iconpos", "left")
            .attr("data-inline", "true")
            .attr("data-mini", "true")
            .addClass("watchlist-status-icon")
            .text(iconLabel);

        var $title = $("<h2></h2>")
            .addClass("watchlist-entry-title")
            .text(movie.title);
        var $meta = $("<p></p>").addClass("watchlist-entry-meta");
        var $statusLine = $("<p></p>").addClass("watchlist-entry-status");
        var $notes;
        var $actions;

        $meta.append($("<span></span>").text(String(movie.year)));
        $meta.append(document.createTextNode(" · "));
        $meta.append($("<span></span>").text(movie.genre));

        $statusLine
            .append($("<span></span>")
                .addClass("watchlist-priority priority-" + movie.priority)
                .text(priority + " priority"))
            .append(document.createTextNode(" · "))
            .append($("<span></span>")
                .addClass("watchlist-status " + (movie.watched ? "is-watched" : "is-unwatched"))
                .text(status));

        $entry.append($iconBtn);
        $entry.append($title);
        $entry.append($meta);
        $entry.append($statusLine);

        if (movie.notes) {
            $notes = $("<p></p>")
                .addClass("watchlist-entry-notes")
                .text(movie.notes);
            $entry.append($notes);
        }

        $actions = $("<div></div>")
            .addClass("watchlist-actions")
            .attr("data-role", "controlgroup")
            .attr("data-type", "horizontal")
            .attr("data-mini", "true");

        $actions.append(
            $("<button></button>")
                .attr("type", "button")
                .attr("data-role", "button")
                .attr("data-theme", movie.watched ? "a" : "c")
                .attr("data-icon", toggleIcon)
                .attr("data-movie-id", movie.id)
                .addClass("js-toggle-watched")
                .text(toggleLabel)
        );

        $actions.append(
            $("<button></button>")
                .attr("type", "button")
                .attr("data-role", "button")
                .attr("data-icon", "edit")
                .attr("data-movie-id", movie.id)
                .addClass("js-edit-movie")
                .text("Edit")
        );

        $actions.append(
            $("<button></button>")
                .attr("type", "button")
                .attr("data-role", "button")
                .attr("data-icon", "delete")
                .attr("data-movie-id", movie.id)
                .addClass("js-delete-movie")
                .text("Delete")
        );

        $entry.append($actions);
        $li.append($entry);

        return $li;
    }

    function renderWatchlist() {
        var loaded = loadWatchlist();
        var $list = $("#watchlist-movies");
        var $empty = $("#watchlist-empty");
        var filterValue;
        var movies;
        var i;

        if (!$list.length) {
            return;
        }

        filterValue = preserveFilterValue($list);

        if (!loaded.ok) {
            updateSummary([]);
            $list.empty();
            if ($list.hasClass("ui-listview")) {
                $list.listview("refresh");
            }
            $empty.prop("hidden", true);
            showWatchlistFeedback(loaded.error, true);
            return;
        }

        movies = sortMovies(loaded.movies);
        updateSummary(movies);
        $list.empty();

        if (!movies.length) {
            $empty.prop("hidden", false);
            $list.hide();
            $list.prev(".ui-filterable").hide();
            if ($list.hasClass("ui-listview")) {
                $list.listview("refresh");
            }
            return;
        }

        $empty.prop("hidden", true);
        $list.show();
        $list.prev(".ui-filterable").show();

        for (i = 0; i < movies.length; i += 1) {
            $list.append(buildMovieItem(movies[i]));
        }

        if ($list.hasClass("ui-listview")) {
            $list.listview("refresh");
        } else {
            $list.listview();
        }

        $list.find(".watchlist-status-icon").buttonMarkup();
        $list.find("button[data-role='button']").buttonMarkup();
        $list.find(".watchlist-actions").controlgroup().controlgroup("refresh");

        /*
            Re-apply the previous search so the visible list stays filtered
            after add / edit / delete / toggle operations.
        */
        restoreFilterValue($list, filterValue);

        try {
            if ($list.data("mobile-filterable")) {
                $list.filterable("refresh");
            }
        } catch (ignore) {
            /* Filterable may not be bound yet on first paint. */
        }
    }

    function prepareYearField() {
        var maxYear = currentYear();
        $("#wl-release-year").attr("max", maxYear);
        $("#wl-year-hint").text(
            "Use a four-digit year from " + MIN_YEAR + " through " + maxYear + "."
        );
    }

    /* ------------------------------------------------------------------ */
    /* Event handlers (bound once)                                         */
    /* ------------------------------------------------------------------ */

    function bindHandlers() {
        if (handlersBound) {
            return;
        }
        handlersBound = true;

        $(document).on("pagebeforeshow", "#watchlist", function () {
            renderWatchlist();
            if (pendingFeedback) {
                showWatchlistFeedback(pendingFeedback, false);
                pendingFeedback = "";
            }
        });

        $(document).on("pagebeforeshow", "#add-to-watchlist", function () {
            prepareYearField();

            /*
                Edit mode sets keepEditMode before changePage. Any other
                arrival (Add button, back button, direct URL) restores add mode.
            */
            if (keepEditMode) {
                keepEditMode = false;
                return;
            }

            enterAddMode();
        });

        $(document).on("click", "#add-watchlist-btn, #watchlist-empty a[href='#add-to-watchlist']", function () {
            enterAddMode();
        });

        $(document).on("submit", "#watchlist-form", function (event) {
            var result;
            var saved;
            var message;

            event.preventDefault();

            result = validateMovieData({
                title: $("#wl-movie-title").val(),
                yearText: $.trim($("#wl-release-year").val()),
                genre: $("#wl-subgenre").val(),
                priority: $("#watchlist-form input[name='watch-priority']:checked").val(),
                notes: $("#wl-notes").val(),
                watched: $("#wl-already-watched").is(":checked")
            }, editingId);

            if (!result.valid) {
                showFormFeedback(result.errors);
                return;
            }

            if (editingId) {
                saved = updateMovie(editingId, result.movie, editingCreatedAt);
                message = result.movie.title + " (" + result.movie.year +
                    ") has been updated.";
            } else {
                saved = addMovie(result.movie);
                message = result.movie.title + " (" + result.movie.year +
                    ") has been added to your watchlist.";
            }

            if (!saved.ok) {
                showFormFeedback([{ field: null, message: saved.error }]);
                return;
            }

            resetForm();
            pendingFeedback = message;
            $.mobile.changePage("#watchlist", {
                reverse: true,
                changeHash: true
            });
        });

        $(document).on("click", ".watchlist-status-icon", function (event) {
            event.preventDefault();
        });

        $(document).on("click", ".js-toggle-watched", function (event) {
            var id = $(this).attr("data-movie-id");
            var result;

            event.preventDefault();
            event.stopPropagation();

            result = toggleWatched(id);
            if (!result.ok) {
                showWatchlistFeedback(result.error, true);
                return;
            }

            showWatchlistFeedback(
                result.movie.title + " marked as " +
                    statusLabel(result.movie.watched).toLowerCase() + ".",
                false
            );
            renderWatchlist();
        });

        $(document).on("click", ".js-edit-movie", function (event) {
            var id = $(this).attr("data-movie-id");
            var found;

            event.preventDefault();
            event.stopPropagation();

            found = findMovieById(id);
            if (!found.ok) {
                showWatchlistFeedback(found.error, true);
                return;
            }

            enterEditMode(found.movie);
            $.mobile.changePage("#add-to-watchlist", {
                changeHash: true
            });
        });

        $(document).on("click", ".js-delete-movie", function (event) {
            var id = $(this).attr("data-movie-id");
            var found;
            var result;

            event.preventDefault();
            event.stopPropagation();

            found = findMovieById(id);
            if (!found.ok) {
                showWatchlistFeedback(found.error, true);
                return;
            }

            if (!window.confirm(
                    "Remove \"" + found.movie.title + " (" + found.movie.year +
                    ")\" from your watchlist?"
                )) {
                return;
            }

            result = deleteMovie(id);
            if (!result.ok) {
                showWatchlistFeedback(result.error, true);
                return;
            }

            showWatchlistFeedback(
                found.movie.title + " (" + found.movie.year +
                    ") has been removed from your watchlist.",
                false
            );
            renderWatchlist();
        });
    }

    $(document).on("mobileinit", function () {
        /* Handlers that must exist before jQuery Mobile finishes init. */
    });

    $(bindHandlers);

    $(document).on("pagecreate", "#watchlist", function () {
        prepareYearField();
        renderWatchlist();
    });

    $(document).on("pagecreate", "#add-to-watchlist", function () {
        prepareYearField();
    });

}(jQuery, window, document));
