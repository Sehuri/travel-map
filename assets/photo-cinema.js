(function () {
  "use strict";

  window.initializePhotoCinema = function (photos, visits, journeys, openViewer) {
    const root = document.querySelector("#photo-cinema");
    const find = selector => root.querySelector(selector);
    const images = window.TRAVEL_PHOTOS;
    const number = new Intl.NumberFormat("zh-CN");
    const scope = find("#photo-scope");
    const citySelect = find("#cinema-city-select");
    const journeySelect = find("#cinema-journey");
    const viewButtons = [...root.querySelectorAll("[data-photo-view]")];
    const wall = find("#travel-photo-wall");
    const grid = find("#travel-photo-grid");
    const feature = find("#travel-photo-feature");
    const more = find("#travel-photo-more");
    const player = find("#cinema-view");
    const screen = find("#cinema-screen");
    const frame = find("#cinema-image");
    const filmstrip = find("#cinema-filmstrip");
    const play = find("#cinema-play");
    const shuffle = find("#cinema-shuffle");
    const previous = find("#cinema-prev");
    const next = find("#cinema-next");
    const empty = find("#travel-photo-empty");
    const status = find("#cinema-status");

    const dates = new Map();
    for (const visit of visits) {
      if (visit.date && visit.date > (dates.get(visit.name) || "")) dates.set(visit.name, visit.date);
    }
    const all = photos.map(photo => ({ photo, cityName: photo.cityName, date: dates.get(photo.cityName) }));
    const byUrl = new Map(all.map(entry => [entry.photo.imageUrl, entry]));
    const cities = new Map();
    for (const entry of all) {
      if (!cities.has(entry.cityName)) cities.set(entry.cityName, []);
      cities.get(entry.cityName).push(entry);
    }
    const trips = new Map();
    const photoTrips = new Map();
    for (const journey of journeys) {
      const stops = new Map((journey.stops || []).map((stop, index) => [stop.cityName, { stop, index }]));
      const seen = new Set();
      const entries = (journey.photos || []).flatMap((linked, index) => {
        const original = byUrl.get(linked.imageUrl);
        if (!original || seen.has(linked.imageUrl)) return [];
        seen.add(linked.imageUrl);
        if (!photoTrips.has(linked.imageUrl)) photoTrips.set(linked.imageUrl, journey.title);
        const cityName = linked.cityName || original.cityName;
        const arrival = stops.get(cityName);
        return [{
          photo: { ...original.photo, caption: linked.caption || original.photo.caption },
          cityName,
          date: arrival?.stop.arrivalDate || journey.startDate,
          journeyTitle: journey.title,
          stopOrder: Number(arrival?.stop.stopOrder ?? arrival?.index ?? Number.MAX_SAFE_INTEGER),
          photoOrder: Number(linked.sortOrder ?? index)
        }];
      }).sort((a, b) => a.stopOrder - b.stopOrder || a.photoOrder - b.photoOrder);
      if (entries.length) trips.set(journey.slug, entries);
    }

    for (const [name, entries] of cities) citySelect.add(new Option(`${name} · ${number.format(entries.length)} 张`, name));
    for (const [slug, entries] of trips) journeySelect.add(new Option(`${entries[0].journeyTitle} · ${number.format(entries.length)} 张`, slug));
    scope.querySelector('[value="city"]').disabled = !cities.size;
    scope.querySelector('[value="journey"]').disabled = !trips.size;

    let view = "wall";
    let entries = all;
    let selected = all[0]?.photo.imageUrl;
    let playback = false;
    let random = false;
    let timer;
    let wallEntries = [];
    let rendered = 0;
    const batchSize = 24;

    const activeIndex = () => Math.max(0, entries.findIndex(entry => entry.photo.imageUrl === selected));
    const entryTitle = entry => entry.photo.caption || `${entry.cityName}的旅行照片`;
    const context = entry => entry.journeyTitle || photoTrips.get(entry.photo.imageUrl) || entry.date || "";

    function updatePlayback(nextState = playback) {
      playback = nextState;
      clearTimeout(timer);
      play.textContent = playback ? "暂停" : "播放";
      play.setAttribute("aria-pressed", String(playback));
      if (playback && !document.hidden && view === "cinema" && entries.length > 1) {
        timer = setTimeout(() => step(1), 6500);
      }
    }

    function updatePlayer() {
      if (view !== "cinema" || !entries.length) return;
      const index = activeIndex();
      const entry = entries[index];
      status.textContent = "";
      frame.hidden = false;
      if (frame.dataset.photoOriginal !== selected) images.setImage(frame, selected, { size: "large", loading: "eager" });
      screen.setAttribute("aria-label", `查看大图 · ${entryTitle(entry)}`);
      frame.alt = entryTitle(entry);
      find("#cinema-city").textContent = entry.cityName;
      find("#cinema-context").textContent = context(entry);
      find("#cinema-caption").textContent = entry.photo.caption || "";
      find("#cinema-count").textContent = `${index + 1} / ${number.format(entries.length)} 张`;
      for (const button of filmstrip.children) {
        if (button.dataset.photo === selected) button.setAttribute("aria-current", "true");
        else button.removeAttribute("aria-current");
      }
      const thumb = filmstrip.children[index];
      if (thumb) filmstrip.scrollLeft = thumb.offsetLeft - (filmstrip.clientWidth - thumb.clientWidth) / 2;
    }

    function choose(entry) {
      selected = entry.photo.imageUrl;
      updatePlayer();
      updatePlayback();
    }

    function step(delta) {
      if (entries.length > 1) choose(entries[(activeIndex() + delta + entries.length) % entries.length]);
    }

    function browse(entry, button) {
      updatePlayback(false);
      choose(entry);
      openViewer(entries, selected, button, choose);
    }

    function thumbnail(entry, size) {
      const image = document.createElement("img");
      image.alt = "";
      images.setImage(image, entry.photo.imageUrl, { size });
      image.addEventListener("error", () => { image.hidden = true; }, { once: true });
      return image;
    }

    function photoButton(entry, size, action) {
      const button = document.createElement("button");
      button.type = "button";
      button.dataset.photo = entry.photo.imageUrl;
      button.setAttribute("aria-label", entryTitle(entry));
      button.append(thumbnail(entry, size));
      button.addEventListener("click", () => action(entry, button));
      return button;
    }

    function appendWall() {
      const nextBatch = wallEntries.slice(rendered, rendered + batchSize);
      for (const entry of nextBatch) grid.append(photoButton(entry, "thumb", browse));
      rendered += nextBatch.length;
      more.hidden = rendered >= wallEntries.length;
    }

    function drawWall() {
      feature.replaceChildren();
      grid.replaceChildren();
      rendered = 0;
      if (!entries.length) return;
      const current = entries[activeIndex()];
      wallEntries = entries.filter(entry => entry !== current);
      const button = photoButton(current, "cover", browse);
      const details = document.createElement("div");
      const city = document.createElement("h3");
      city.textContent = current.cityName;
      const info = document.createElement("p");
      info.textContent = context(current);
      const caption = document.createElement("p");
      caption.textContent = current.photo.caption || "";
      details.append(city, info, caption);
      feature.append(button, details);
      appendWall();
    }

    function drawFilmstrip() {
      filmstrip.replaceChildren(...entries.map(entry => photoButton(entry, "thumb", choose)));
      updatePlayer();
    }

    function drawView() {
      wall.hidden = view !== "wall" || !entries.length;
      player.hidden = view !== "cinema" || !entries.length;
      empty.hidden = !!entries.length;
      find("#travel-photo-reset").hidden = scope.value === "all";
      find("#travel-photo-count").textContent = `${number.format(entries.length)} 张照片`;
      for (const button of viewButtons) button.setAttribute("aria-pressed", String(button.dataset.photoView === view));
      for (const button of [previous, next, play, shuffle]) button.hidden = entries.length < 2;
      if (view === "wall") drawWall();
      else drawFilmstrip();
      updatePlayback(false);
    }

    function rangeEntries() {
      if (scope.value === "city") return cities.get(citySelect.value) || [];
      if (scope.value === "journey") return trips.get(journeySelect.value) || [];
      return all;
    }

    function changeRange() {
      find("#cinema-city-wrap").hidden = scope.value !== "city";
      find("#cinema-journey-wrap").hidden = scope.value !== "journey";
      entries = rangeEntries();
      selected = entries[0]?.photo.imageUrl;
      random = false;
      shuffle.setAttribute("aria-pressed", "false");
      drawView();
    }

    function switchView(nextView) {
      if (view === nextView) return;
      view = nextView;
      drawView();
    }

    scope.addEventListener("change", changeRange);
    citySelect.addEventListener("change", changeRange);
    journeySelect.addEventListener("change", changeRange);
    for (const button of viewButtons) button.addEventListener("click", () => switchView(button.dataset.photoView));
    more.addEventListener("click", () => {
      const first = rendered;
      appendWall();
      grid.children[first]?.focus();
    });
    find("#travel-photo-reset").addEventListener("click", () => {
      scope.value = "all";
      changeRange();
      scope.focus();
    });
    frame.addEventListener("error", () => {
      frame.hidden = true;
      status.textContent = "这张照片暂时无法加载，可查看下一张。";
    });
    screen.addEventListener("click", () => browse(entries[activeIndex()], screen));
    play.addEventListener("click", () => updatePlayback(!playback));
    previous.addEventListener("click", () => step(-1));
    next.addEventListener("click", () => step(1));
    shuffle.addEventListener("click", () => {
      random = !random;
      shuffle.setAttribute("aria-pressed", String(random));
      entries = [...rangeEntries()];
      if (random) {
        for (let i = entries.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [entries[i], entries[j]] = [entries[j], entries[i]];
        }
      }
      drawFilmstrip();
      updatePlayback();
    });
    player.addEventListener("keydown", event => {
      if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
      event.preventDefault();
      step(event.key === "ArrowLeft" ? -1 : 1);
    });
    document.addEventListener("visibilitychange", () => updatePlayback(false));
    if (window.IntersectionObserver) new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) updatePlayback(false);
    }).observe(root);

    const requestedCity = new URLSearchParams(location.search).get("photo-city");
    if (requestedCity && cities.has(requestedCity)) {
      scope.value = "city";
      citySelect.value = requestedCity;
    }
    root.hidden = false;
    changeRange();

    return {
      playAll(city) {
        scope.value = cities.has(city) ? "city" : "all";
        if (scope.value === "city") citySelect.value = city;
        view = "cinema";
        changeRange();
        updatePlayback(entries.length > 1);
      }
    };
  };
})();
