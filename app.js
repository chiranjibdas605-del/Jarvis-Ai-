
(() => {
  "use strict";

  const $ = id => document.getElementById(id);
  const chatBox = $("chatBox");
  const userInput = $("userInput");

  let history = [];
  let recognition = null;
  let notes = load("jarvisNotes");
  let reminders = load("jarvisReminders");

  function toast(message) {
    const el = $("toast");
    el.textContent = message;
    el.classList.add("show");
    setTimeout(() => el.classList.remove("show"), 2500);
  }

  function setOrb(state) {
    $("orb").classList.remove("listening", "thinking");
    if (state === "listening" || state === "thinking") {
      $("orb").classList.add(state);
    }
    $("orbLabel").textContent = state.toUpperCase();
  }

  function addMessage(message, type = "assistant", links = []) {
    const div = document.createElement("div");
    div.className = "message " + type;

    if (type === "assistant") {
      const title = document.createElement("b");
      title.textContent = "JARVIS";
      div.appendChild(title);
    }

    const p = document.createElement("p");
    p.textContent = String(message);
    div.appendChild(p);

    links.forEach(item => {
      const a = document.createElement("a");
      a.href = item.url;
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      a.textContent = item.title + " — Read more";
      div.appendChild(a);
    });

    chatBox.appendChild(div);
    chatBox.scrollTop = chatBox.scrollHeight;
    return div;
  }

  function speak(message) {
    if (!$("speakToggle").checked || !("speechSynthesis" in window)) return;

    speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(message);
    utterance.lang = $("language").value || "en-IN";
    utterance.rate = 0.95;
    utterance.pitch = 0.9;

    const prefix = utterance.lang.slice(0, 2).toLowerCase();
    const voice = speechSynthesis.getVoices().find(v =>
      v.lang.toLowerCase().startsWith(prefix)
    );

    if (voice) utterance.voice = voice;

    utterance.onstart = () => setOrb("speaking");
    utterance.onend = () => setOrb("standby");

    speechSynthesis.speak(utterance);
  }

  async function askAI(message) {
    addMessage(message, "user");
    const loading = addMessage("JARVIS is thinking...");

    setOrb("thinking");

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message,
          history: history.slice(-10)
        })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "AI request failed");
      }

      loading.remove();

      const reply = data.reply || "I could not generate a reply.";
      addMessage(reply);
      speak(reply);

      history.push(
        { role: "user", content: message },
        { role: "assistant", content: reply }
      );

      history = history.slice(-10);

      if (!$("speakToggle").checked) setOrb("standby");

    } catch (error) {
      loading.remove();
      addMessage("Sorry, " + error.message);
      setOrb("standby");
    }
  }

  async function searchWikipedia(query) {
    addMessage("Searching Wikipedia: " + query, "user");
    setOrb("thinking");

    try {
      const response = await fetch(
        "/api/search?q=" + encodeURIComponent(query)
      );

      const data = await response.json();

      if (!response.ok) throw new Error(data.error || "Search failed");

      if (!data.results || !data.results.length) {
        addMessage("No results found.");
      } else {
        addMessage("Here are the search results:");

        data.results.forEach(item => {
          addMessage(item.title + "\n" + item.snippet, "assistant", [
            { title: item.title, url: item.url }
          ]);
        });
      }
    } catch (error) {
      addMessage("Search error: " + error.message);
    }

    setOrb("standby");
  }

  function calculate(expression) {
    const input = expression.replace(/\s/g, "");
    const tokens = input.match(/\d+(?:\.\d+)?|[()+\-*/%]/g);

    if (!tokens || tokens.join("") !== input) {
      throw new Error("Invalid calculation.");
    }

    let pos = 0;

    function factor() {
      const token = tokens[pos++];

      if (token === "-") return -factor();
      if (token === "+") return factor();

      if (token === "(") {
        const value = addSub();
        if (tokens[pos++] !== ")") throw new Error("Missing bracket.");
        return value;
      }

      if (token === undefined) throw new Error("Incomplete calculation.");

      return Number(token);
    }

    function mulDiv() {
      let value = factor();

      while (["*", "/", "%"].includes(tokens[pos])) {
        const op = tokens[pos++];
        const next = factor();

        if ((op === "/" || op === "%") && next === 0) {
          throw new Error("Cannot divide by zero.");
        }

        if (op === "*") value *= next;
        if (op === "/") value /= next;
        if (op === "%") value %= next;
      }

      return value;
    }

    function addSub() {
      let value = mulDiv();

      while (tokens[pos] === "+" || tokens[pos] === "-") {
        const op = tokens[pos++];
        const next = mulDiv();
        value = op === "+" ? value + next : value - next;
      }

      return value;
    }

    const result = addSub();

    if (pos !== tokens.length || !Number.isFinite(result)) {
      throw new Error("Invalid calculation.");
    }

    return Number(result.toFixed(8));
  }

  function openCalculator() {
    $("calculatorModal").hidden = false;
    $("calculatorInput").focus();
  }

  function runCalculator() {
    try {
      const result = calculate($("calculatorInput").value);
      $("calculatorResult").textContent = "Result: " + result;
      speak("The answer is " + result);
    } catch (error) {
      $("calculatorResult").textContent = error.message;
    }
  }

  function tellTime() {
    const now = new Date();
    const result = "The time is " + now.toLocaleTimeString() +
      ". Today's date is " + now.toLocaleDateString() + ".";

    addMessage(result);
    speak(result);
  }

  function updateClock() {
    const now = new Date();
    $("clock").textContent = now.toLocaleTimeString();
    $("todayDate").textContent = now.toLocaleDateString();

    const hour = now.getHours();
    $("greeting").textContent =
      hour < 12 ? "MORNING" : hour < 17 ? "AFTERNOON" : "EVENING";
  }

  async function getWeather() {
    if (!navigator.geolocation) {
      addMessage("Location is not supported by your browser.");
      return;
    }

    addMessage("Checking your local weather...");
    setOrb("thinking");

    navigator.geolocation.getCurrentPosition(async position => {
      try {
        const { latitude, longitude } = position.coords;

        const url =
          "https://api.open-meteo.com/v1/forecast" +
          "?latitude=" + latitude +
          "&longitude=" + longitude +
          "&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code" +
          "&timezone=auto";

        const response = await fetch(url);
        if (!response.ok) throw new Error("Weather service unavailable.");

        const data = await response.json();
        const current = data.current;

        const codes = {
          0:"Clear sky", 1:"Mainly clear", 2:"Partly cloudy",
          3:"Overcast", 45:"Fog", 48:"Fog",
          51:"Light drizzle", 53:"Drizzle", 55:"Heavy drizzle",
          61:"Light rain", 63:"Rain", 65:"Heavy rain",
          71:"Light snow", 73:"Snow", 75:"Heavy snow",
          80:"Rain showers", 81:"Rain showers", 82:"Heavy showers",
          95:"Thunderstorm"
        };

        const result =
          "Weather: " + (codes[current.weather_code] || "Unknown") +
          ". Temperature: " + current.temperature_2m + "°C." +
          " Feels like: " + current.apparent_temperature + "°C." +
          " Humidity: " + current.relative_humidity_2m + "%.";

        addMessage(result);
        speak(result);

      } catch (error) {
        addMessage(error.message);
      }

      setOrb("standby");

    }, () => {
      addMessage("Please allow location permission to check weather.");
      setOrb("standby");
    });
  }

  function load(key) {
    try {
      const data = JSON.parse(localStorage.getItem(key) || "[]");
      return Array.isArray(data) ? data : [];
    } catch {
      return [];
    }
  }

  function renderNotes() {
    const list = $("notesList");
    list.replaceChildren();
    $("noteCount").textContent = notes.length;

    if (!notes.length) {
      const p = document.createElement("p");
      p.className = "empty";
      p.textContent = "No notes saved yet.";
      list.appendChild(p);
      return;
    }

    notes.forEach((note, index) => {
      const row = document.createElement("div");
      row.className = "saved-item";

      const span = document.createElement("span");
      span.textContent = note;

      const button = document.createElement("button");
      button.className = "delete-btn";
      button.textContent = "DELETE";

      button.addEventListener("click", () => {
        notes.splice(index, 1);
        localStorage.setItem("jarvisNotes", JSON.stringify(notes));
        renderNotes();
      });

      row.append(span, button);
      list.appendChild(row);
    });
  }

  $("noteForm").addEventListener("submit", event => {
    event.preventDefault();

    const input = $("noteInput");
    const value = input.value.trim();

    if (!value) return toast("Write a note first.");

    notes.push(value);
    localStorage.setItem("jarvisNotes", JSON.stringify(notes));

    input.value = "";
    renderNotes();
    toast("Note saved.");
  });

  function renderReminders() {
    const list = $("remindersList");
    list.replaceChildren();
    $("reminderCount").textContent = reminders.length;

    if (!reminders.length) {
      const p = document.createElement("p");
      p.className = "empty";
      p.textContent = "No reminders yet.";
      list.appendChild(p);
      return;
    }

    reminders.forEach((item, index) => {
      const row = document.createElement("div");
      row.className = "saved-item";

      const span = document.createElement("span");
      span.textContent = item.text + " — " +
        new Date(item.time).toLocaleString();

      const button = document.createElement("button");
      button.className = "delete-btn";
      button.textContent = "DELETE";

      button.addEventListener("click", () => {
        reminders.splice(index, 1);
        localStorage.setItem("jarvisReminders", JSON.stringify(reminders));
        renderReminders();
      });

      row.append(span, button);
      list.appendChild(row);
    });
  }

  $("reminderForm").addEventListener("submit", async event => {
    event.preventDefault();

    const text = $("reminderText").value.trim();
    const time = $("reminderTime").value;

    if (!text || !time || new Date(time).getTime() <= Date.now()) {
      return toast("Enter a title and future date/time.");
    }

    reminders.push({ text, time, notified:false });

    localStorage.setItem("jarvisReminders", JSON.stringify(reminders));

    $("reminderText").value = "";
    $("reminderTime").value = "";

    renderReminders();

    if ("Notification" in window && Notification.permission === "default") {
      try {
        await Notification.requestPermission();
      } catch {}
    }

    toast("Reminder saved. Keep JARVIS open for alerts.");
  });

  function checkReminders() {
    let changed = false;

    reminders.forEach(item => {
      if (!item.notified && new Date(item.time).getTime() <= Date.now()) {
        item.notified = true;
        changed = true;

        const message = "Reminder: " + item.text;
        addMessage(message);
        speak(message);

        if ("Notification" in window && Notification.permission === "granted") {
          try {
            new Notification("JARVIS Reminder", { body:item.text });
          } catch {}
        }
      }
    });

    if (changed) {
      localStorage.setItem("jarvisReminders", JSON.stringify(reminders));
      renderReminders();
    }
  }

  function openApp(name) {
    const urls = {
      google:"https://www.google.com/",
      youtube:"https://www.youtube.com/",
      instagram:"https://www.instagram.com/",
      facebook:"https://www.facebook.com/",
      whatsapp:"https://web.whatsapp.com/"
    };

    if (!urls[name]) return false;

    window.open(urls[name], "_blank");
    return true;
  }

  async function runCommand(message) {
    const text = message.trim();
    const lower = text.toLowerCase();

    if (!text) return;

    const searchMatch = text.match(/^(?:search|find|wikipedia)\s+(.+)$/i);

    if (searchMatch) {
      await searchWikipedia(searchMatch[1]);
      return;
    }

    const calcMatch = text.match(/^(?:calculate|calc|solve)\s+(.+)$/i);

    if (calcMatch) {
      addMessage(text, "user");
      try {
        const result = calculate(calcMatch[1]);
        addMessage("Answer: " + result);
        speak("The answer is " + result);
      } catch (error) {
        addMessage(error.message);
      }
      return;
    }

    const appMatch = lower.match(/\b(google|youtube|instagram|facebook|whatsapp)\b/);

    if (appMatch && (lower.includes("open") || lower === appMatch[1])) {
      addMessage(text, "user");
      const opened = openApp(appMatch[1]);
      addMessage(opened ? "Opening " + appMatch[1] + "." : "Could not open app.");
      return;
    }

    if (lower.includes("time") || lower.includes("date") ||
        lower.includes("समय") || lower.includes("तारीख")) {
      addMessage(text, "user");
      tellTime();
      return;
    }

    if (lower.includes("weather") || lower.includes("मौसम")) {
      addMessage(text, "user");
      await getWeather();
      return;
    }

    if (lower === "calculator" || lower.includes("open calculator")) {
      addMessage(text, "user");
      openCalculator();
      return;
    }

    if (lower === "notes" || lower.includes("open notes")) {
      addMessage(text, "user");
      $("notesPanel").scrollIntoView({ behavior:"smooth" });
      return;
    }

    if (lower === "reminders" || lower.includes("open reminders")) {
      addMessage(text, "user");
      $("remindersPanel").scrollIntoView({ behavior:"smooth" });
      return;
    }

    await askAI(text);
  }

  $("chatForm").addEventListener("submit", event => {
    event.preventDefault();
    const message = userInput.value.trim();
    if (!message) return;
    userInput.value = "";
    runCommand(message);
  });

  document.querySelectorAll("[data-action]").forEach(button => {
    button.addEventListener("click", () => {
      const action = button.dataset.action;

      if (action === "time") tellTime();
      if (action === "weather") getWeather();
      if (action === "calculator") openCalculator();
      if (action === "notes") $("notesPanel").scrollIntoView({behavior:"smooth"});
      if (action === "reminders") $("remindersPanel").scrollIntoView({behavior:"smooth"});

      if (action === "search") {
        const query = prompt("What should I search on Wikipedia?");
        if (query && query.trim()) searchWikipedia(query.trim());
      }
    });
  });

  $("calculateBtn").addEventListener("click", runCalculator);
  $("calculatorInput").addEventListener("keydown", event => {
    if (event.key === "Enter") runCalculator();
  });

  $("closeCalculator").addEventListener("click", () => {
    $("calculatorModal").hidden = true;
  });

  $("calculatorModal").addEventListener("click", event => {
    if (event.target === $("calculatorModal")) {
      $("calculatorModal").hidden = true;
    }
  });

  const SpeechRecognition =
    window.SpeechRecognition || window.webkitSpeechRecognition;

  if (SpeechRecognition) {
    recognition = new SpeechRecognition();
    recognition.continuous = false;
    recognition.interimResults = false;

    recognition.onstart = () => {
      setOrb("listening");
      $("voiceStatus").textContent = "Listening... speak now.";
      $("micBtn").textContent = "LISTENING...";
    };

    recognition.onend = () => {
      setOrb("standby");
      $("voiceStatus").textContent = "Tap the microphone to speak.";
      $("micBtn").textContent = "🎙 START LISTENING";
    };

    recognition.onerror = event => {
      $("voiceStatus").textContent =
        event.error === "not-allowed"
          ? "Microphone permission denied."
          : "Voice error. Please try again.";
    };

    recognition.onresult = event => {
      const text = event.results[0][0].transcript;
      userInput.value = text;
      runCommand(text);
    };

    $("micBtn").addEventListener("click", () => {
      recognition.lang = $("language").value || "en-IN";
      try {
        recognition.start();
      } catch {
        toast("Voice recognition is already active.");
      }
    });

  } else {
    $("micBtn").disabled = true;
    $("micBtn").textContent = "VOICE NOT SUPPORTED";
    $("voiceStatus").textContent = "Try Chrome on Android for voice input.";
  }

  function updateClock() {
    const now = new Date();
    $("clock").textContent = now.toLocaleTimeString();
    $("todayDate").textContent = now.toLocaleDateString();

    const hour = now.getHours();
    $("greeting").textContent =
      hour < 12 ? "MORNING" : hour < 17 ? "AFTERNOON" : "EVENING";
  }

  updateClock();
  setInterval(updateClock, 1000);
  setInterval(checkReminders, 15000);

  renderNotes();
  renderReminders();
  setOrb("standby");
  if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").catch(console.error);
  });
  }
  console.log("JARVIS AI loaded successfully.");
})();
