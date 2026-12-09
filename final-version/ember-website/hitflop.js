// Hit or Flop game for the Ember homepage (plain JavaScript, no jQuery needed).
// Data: EmberSite08/game_trailers.php (SQL is in that file)

(function () {
  var JSON_URL = "EmberSite08/game_trailers.php";
  var CONCLUSIONS = "analytics.html";   // change to conclusions.html if the page is renamed

  // BACKUP: if the PHP can't be reached, the game uses these instead.
  // To fill it: open EmberSite08/game_trailers.php in your browser, copy ALL the text,
  // and paste it between the = and the ; below (replacing the []).
  // SQL that produced it is in game_trailers.php.
  var BACKUP = [];

  // the three questions, each tied to a conclusion
  var QUESTIONS = {
    claim1: { label: "Question 1", text: "Do more trailer views mean more box office?" },
    claim2: { label: "Question 2", text: "Do likes and comments sell tickets?" },
    claim3: { label: "Question 3", text: "Which movies beat their hype, and which fell short?" }
  };

  var money = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", notation: "compact", maximumFractionDigits: 1 });
  var count = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });

  var movies = [], queue = [], current = null;
  var hitLine = 0, medianViews = 0, medianEngagement = 0;
  var played = 0, correct = 0, seenQuestions = {};

  function $(id) { return document.getElementById(id); }

  function median(list) {
    var s = list.slice().sort(function (a, b) { return a - b; });
    var mid = Math.floor(s.length / 2);
    return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
  }

  function shuffle(list) {
    var a = list.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  // which question this movie raises, and a one-line teaser
  function questionFor(m) {
    var bigViews = m.views >= medianViews;
    var engaged = (m.likes + m.comments) / m.views >= medianEngagement;

    if (bigViews && !m.isHit) return { claim: "claim1", tease: "This trailer pulled big numbers, and the movie still flopped." };
    if (!bigViews && m.isHit) return { claim: "claim3", tease: "A quiet trailer turned into a box office hit." };
    if (engaged && !m.isHit) return { claim: "claim2", tease: "Fans flooded this trailer with likes and comments. Ticket sales didn't follow." };
    if (bigViews && m.isHit) return { claim: "claim1", tease: "Big trailer, big box office. But is that the rule, or the exception?" };
    if (engaged && m.isHit) return { claim: "claim2", tease: "Lots of fan love and a hit. Was it the likes, or the audience size?" };
    return { claim: "claim3", tease: "Small trailer, small box office. Some movies broke that pattern." };
  }

  function showMovie() {
    if (queue.length === 0) queue = shuffle(movies);
    current = queue.pop();

    var frame = document.createElement("iframe");
    frame.src = "https://www.youtube-nocookie.com/embed/" + encodeURIComponent(current.video_id);
    frame.title = current.film + " trailer";
    frame.allow = "encrypted-media; picture-in-picture";
    frame.allowFullscreen = true;
    $("hfVideo").innerHTML = "";
    $("hfVideo").appendChild(frame);

    $("hfTitle").textContent = current.film;
    $("hfMeta").textContent = current.year + (current.genre ? " · " + current.genre : "");
    $("hfViews").textContent = count.format(current.views);
    $("hfLikes").textContent = count.format(current.likes);
    $("hfComments").textContent = count.format(current.comments);

    $("hfReveal").classList.remove("show");
    $("hfQuestion").classList.remove("show");
    $("hfHit").disabled = false;
    $("hfFlop").disabled = false;
  }

  function guess(saidHit) {
    $("hfHit").disabled = true;
    $("hfFlop").disabled = true;
    var right = saidHit === current.isHit;
    played++;
    if (right) correct++;

    var result = $("hfResult");
    result.textContent = right ? "You got it!" : "Not quite.";
    result.className = "hf-result " + (right ? "right" : "wrong");
    $("hfRevenue").textContent = money.format(current.worldwide);
    $("hfVerdict").textContent = current.film + " earned " + money.format(current.worldwide) +
      " worldwide, a " + (current.isHit ? "hit" : "flop") + ".";
    $("hfScore").textContent = "Score: " + correct + " of " + played;
    $("hfReveal").classList.add("show");

    // the question pops up after the reveal
    var q = questionFor(current);
    seenQuestions[q.claim] = true;
    var seen = Object.keys(seenQuestions).length;
    $("hfQLabel").textContent = QUESTIONS[q.claim].label + " of 3";
    $("hfQTease").textContent = q.tease;
    $("hfQText").textContent = QUESTIONS[q.claim].text;
    $("hfQLink").href = CONCLUSIONS + "#" + q.claim;
    $("hfQProgress").textContent = seen < 3
      ? "Questions unlocked: " + seen + " of 3. Keep playing to find the rest."
      : "You've unlocked all 3 questions. See every answer on the conclusions page.";
    setTimeout(function () { $("hfQuestion").classList.add("show"); }, 700);
  }

  function start() {
    $("hfHit").addEventListener("click", function () { guess(true); });
    $("hfFlop").addEventListener("click", function () { guess(false); });
    $("hfNext").addEventListener("click", showMovie);

    fetch(JSON_URL, { cache: "no-store" })
      .then(function (res) {
        if (!res.ok) throw new Error(JSON_URL + " returned " + res.status);
        return res.json();
      })
      .catch(function (err) {
        console.warn("Hit or Flop: using BACKUP list.", err);
        if (BACKUP.length) return BACKUP;
        throw err;
      })
      .then(function (rows) {
        var seen = {};
        movies = (rows || []).map(function (r) {
          return {
            film: r.film, year: r.year, genre: r.genre, video_id: r.video_id,
            views: Number(r.views), likes: Number(r.likes),
            comments: Number(r.comments), worldwide: Number(r.worldwide)
          };
        }).filter(function (m) {
          if (!m.video_id || !(m.views > 0) || !(m.worldwide > 0) || seen[m.film]) return false;
          seen[m.film] = true;   // one trailer per movie
          return true;
        });

        if (movies.length < 2) throw new Error("not enough movies returned");

        // hit = earned more than the middle movie in our data
        hitLine = median(movies.map(function (m) { return m.worldwide; }));
        medianViews = median(movies.map(function (m) { return m.views; }));
        medianEngagement = median(movies.map(function (m) { return (m.likes + m.comments) / m.views; }));
        movies.forEach(function (m) { m.isHit = m.worldwide > hitLine; });

        $("hfRule").textContent = "A hit earned more than " + money.format(hitLine) +
          " worldwide, the middle of the " + movies.length + " movies in our data.";
        showMovie();
      })
      .catch(function (err) {
        console.error("Hit or Flop:", err);
        $("hfTitle").textContent = "Couldn't load the trailers.";
        $("hfMeta").textContent = "Check that " + JSON_URL + " opens in your browser.";
      });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
})();
