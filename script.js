(() => {
  "use strict";

  const KEY = "leaf_terminal_knowledge_v1";
  const output = document.getElementById("output");
  const input = document.getElementById("commandInput");
  const form = document.getElementById("commandForm");
  const status = document.getElementById("status");
  const memoryCount = document.getElementById("memoryCount");

  let knowledge = readKnowledge();
  let learningQuestion = null;

  function readKnowledge() {
    try {
      const value = JSON.parse(localStorage.getItem(KEY) || "[]");
      return Array.isArray(value) ? value : [];
    } catch {
      return [];
    }
  }

  function saveKnowledge() {
    localStorage.setItem(KEY, JSON.stringify(knowledge));
    updateStatus();
  }

  function updateStatus() {
    memoryCount.textContent = `WISSEN: ${knowledge.length}`;
  }

  function print(text = "", type = "system") {
    const row = document.createElement("div");
    row.className = `line ${type}`;
    row.textContent = text;
    output.append(row);
    output.scrollTop = output.scrollHeight;
  }

  function normalize(value) {
    return value.toLocaleLowerCase("de-DE")
      .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
      .replace(/[^\p{L}\p{N}\s]/gu, " ")
      .trim().replace(/\s+/g, " ");
  }

  function score(a, b) {
    const aa = normalize(a);
    const bb = normalize(b);
    if (!aa || !bb) return 0;
    if (aa === bb) return 1;
    const wa = new Set(aa.split(" "));
    const wb = new Set(bb.split(" "));
    const common = [...wa].filter(word => wb.has(word)).length;
    const union = new Set([...wa, ...wb]).size;
    const overlap = union ? common / union : 0;
    const contains = aa.includes(bb) || bb.includes(aa) ? 0.78 : 0;
    return Math.max(overlap, contains);
  }

  function findKnowledge(question) {
    let best = null;
    let bestScore = 0;
    for (const item of knowledge) {
      const current = score(question, item.question);
      if (current > bestScore) {
        best = item;
        bestScore = current;
      }
    }
    return bestScore >= 0.5 ? best : null;
  }

  function help() {
    print("VERFÜGBARE BEFEHLE", "heading");
    print("hilfe                 Zeigt diese Übersicht");
    print("lernen                Startet den Lernmodus");
    print("wissen                Zeigt alle gespeicherten Fragen");
    print("suche <begriff>       Durchsucht Leafs Wissen");
    print("loeschen <nummer>     Löscht einen Wissenseintrag");
    print("bearbeiten <nummer>   Ändert einen Wissenseintrag");
    print("clear                 Leert die Terminal-Ausgabe");
    print("info                  Informationen über Leaf");
    print("exit                  Beendet den Lernmodus (Seite bleibt geöffnet)");
    print("");
    print("Du kannst auch einfach eine normale Nachricht schreiben.");
  }

  function showKnowledge() {
    if (!knowledge.length) {
      print("Meine Wissensdatenbank ist noch leer.", "system");
      return;
    }
    print(`GESPEICHERTES WISSEN (${knowledge.length})`, "heading");
    knowledge.forEach((item, index) => {
      print(`[${index + 1}] ${item.question}`, "success");
      print(`    ${item.answer}`);
    });
  }

  function teachStart() {
    learningQuestion = "";
    print("LERNMODUS", "heading");
    print("Welche Frage soll ich lernen? Schreibe sie in die Eingabezeile.");
    status.textContent = "LERNMODUS: FRAGE";
  }

  function saveLearnedAnswer(answer) {
    const question = learningQuestion.trim();
    const cleanAnswer = answer.trim();
    if (!question || !cleanAnswer) {
      print("Frage und Antwort dürfen nicht leer sein.", "error");
      learningQuestion = null;
      status.textContent = "SYSTEM BEREIT";
      return;
    }
    const existing = knowledge.find(item => normalize(item.question) === normalize(question));
    if (existing) {
      existing.answer = cleanAnswer;
      print(`Wissen aktualisiert: "${question}"`, "success");
    } else {
      knowledge.push({ question, answer: cleanAnswer, created: new Date().toISOString() });
      print(`Gelernt: "${question}"`, "success");
    }
    saveKnowledge();
    learningQuestion = null;
    status.textContent = "SYSTEM BEREIT";
    print("Danke! Ich werde diese Antwort bei passenden Fragen verwenden.");
  }

  function deleteEntry(rawIndex) {
    const index = Number(rawIndex) - 1;
    if (!Number.isInteger(index) || index < 0 || index >= knowledge.length) {
      print("Ungültige Nummer. Nutze zuerst 'wissen'.", "error");
      return;
    }
    const removed = knowledge.splice(index, 1)[0];
    saveKnowledge();
    print(`Eintrag gelöscht: "${removed.question}"`, "success");
  }

  function editEntry(rawIndex) {
    const index = Number(rawIndex) - 1;
    if (!Number.isInteger(index) || index < 0 || index >= knowledge.length) {
      print("Ungültige Nummer. Nutze zuerst 'wissen'.", "error");
      return;
    }
    const item = knowledge[index];
    learningQuestion = item.question;
    item._editingIndex = index;
    print(`Bisherige Frage: ${item.question}`, "system");
    print("Gib die neue Antwort ein. Um auch die Frage zu ändern, nutze den Lernmodus und lege einen neuen Eintrag an.");
    status.textContent = "BEARBEITEN: ANTWORT";
    const originalSave = saveLearnedAnswer;
    saveLearnedAnswer = function(answer) {
      item.answer = answer.trim();
      delete item._editingIndex;
      saveKnowledge();
      learningQuestion = null;
      status.textContent = "SYSTEM BEREIT";
      print("Eintrag aktualisiert.", "success");
      saveLearnedAnswer = originalSave;
    };
  }

  function process(raw) {
    const message = raw.trim();
    if (!message) return;

    print(`user@leaf:~$ ${message}`, "user");

    if (learningQuestion !== null) {
      if (status.textContent === "LERNMODUS: FRAGE") {
        learningQuestion = message;
        status.textContent = "LERNMODUS: ANTWORT";
        print("Welche Antwort soll ich auf diese Frage geben?", "leaf");
      } else {
        saveLearnedAnswer(message);
      }
      return;
    }

    const [command, ...rest] = message.split(/\s+/);
    const arg = rest.join(" ");
    const cmd = command.toLocaleLowerCase("de-DE");

    switch (cmd) {
      case "hilfe":
      case "help":
        help();
        return;
      case "lernen":
        teachStart();
        return;
      case "wissen":
        showKnowledge();
        return;
      case "suche":
        if (!arg) {
          print("Verwendung: suche <begriff>", "error");
          return;
        }
        const matches = knowledge.filter(item =>
          normalize(item.question).includes(normalize(arg)) ||
          normalize(item.answer).includes(normalize(arg))
        );
        if (!matches.length) print("Keine passenden Einträge gefunden.");
        else matches.forEach((item, i) => {
          print(`${i + 1}. ${item.question}`, "success");
          print(`   ${item.answer}`);
        });
        return;
      case "loeschen":
      case "löschen":
        deleteEntry(arg);
        return;
      case "bearbeiten":
        editEntry(arg);
        return;
      case "clear":
      case "cls":
        output.replaceChildren();
        return;
      case "info":
        print("Leaf v0.1 – lokaler, beispielbasierter Lern-Chatbot.", "heading");
        print("Ich speichere Frage-Antwort-Beispiele in deinem Browser.");
        print("Ich bin noch kein großes Sprachmodell und kann nicht frei wie ChatGPT denken.");
        print("Deine Einträge werden nicht automatisch an andere Geräte übertragen.");
        return;
      case "exit":
        learningQuestion = null;
        status.textContent = "SYSTEM BEREIT";
        print("Lernmodus beendet. Du kannst weiter mit mir chatten.");
        return;
    }

    const match = findKnowledge(message);
    if (match) {
      print(match.answer, "leaf");
      return;
    }

    print("Das weiß ich noch nicht.", "leaf");
    print("Du kannst es mir beibringen: Tippe 'lernen'.", "system");
  }

  form.addEventListener("submit", event => {
    event.preventDefault();
    const value = input.value;
    input.value = "";
    process(value);
    input.focus();
  });

  document.querySelector(".screen").addEventListener("click", event => {
    if (event.target !== input) input.focus();
  });

  updateStatus();
  print("System erfolgreich gestartet.", "success");
  print("Ich bin Leaf. Tippe 'hilfe', um loszulegen.");
})();