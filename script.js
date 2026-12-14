/* =====================================================
   SQL UNIVERSITY
   Main Application (v3 Clean & Synced)
   Vanilla JavaScript + SQLite WASM
===================================================== */

"use strict";

/* =====================================================
   01. CONFIGURATION & STORAGE
===================================================== */

const CONFIG = {
    storageKey: "sqlUniversityData",
    databaseName: "SQL University",
    totalLessons: 7
};

const defaultData = {
    completedLessons: [],
    quizResults: {},
    certificates: [],
    totalStudyTime: 0
};

function getAppData() {
    try {
        const saved = JSON.parse(localStorage.getItem(CONFIG.storageKey) || "{}");
        return {
            ...defaultData,
            ...saved,
            completedLessons: Array.isArray(saved.completedLessons) ? saved.completedLessons : [],
            quizResults: saved.quizResults || {},
            certificates: Array.isArray(saved.certificates) ? saved.certificates : [],
            totalStudyTime: Number(saved.totalStudyTime) || 0
        };
    } catch (error) {
        console.error("Unable to load saved data:", error);
        return { ...defaultData };
    }
}

let appData = getAppData();

function saveAppData() {
    try {
        localStorage.setItem(CONFIG.storageKey, JSON.stringify(appData));
        return true;
    } catch (error) {
        console.error("Unable to save application data:", error);
        showMessage("Unable to save progress. Check browser storage.");
        return false;
    }
}


/* =====================================================
   02. DOM HELPERS & TOAST
===================================================== */

const $ = (selector, parent = document) => parent.querySelector(selector);
const $$ = (selector, parent = document) => [...parent.querySelectorAll(selector)];

function showMessage(message) {
    let toast = $("#sql-toast");

    if (!toast) {
        toast = document.createElement("div");
        toast.id = "sql-toast";
        toast.className = "sql-toast";
        toast.setAttribute("role", "status");
        toast.setAttribute("aria-live", "polite");
        document.body.appendChild(toast);
    }

    toast.textContent = message;
    toast.classList.add("is-visible");

    clearTimeout(showMessage.timeout);
    showMessage.timeout = setTimeout(() => {
        toast.classList.remove("is-visible");
    }, 3000);
}

function prefersReducedMotion() {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[char]);
}


/* =====================================================
   03. MOBILE NAVIGATION & SMOOTH SCROLL
===================================================== */

function initializeNavigation() {
    const menuButton = $(".menu-btn");
    const navigation = $(".nav-links");

    if (!menuButton || !navigation) return;

    function closeMenu() {
        navigation.classList.remove("active");
        menuButton.setAttribute("aria-expanded", "false");
    }

    menuButton.setAttribute("aria-expanded", "false");

    menuButton.addEventListener("click", () => {
        const isOpen = navigation.classList.toggle("active");
        menuButton.setAttribute("aria-expanded", String(isOpen));
    });

    $$(".nav-links a").forEach(link => link.addEventListener("click", closeMenu));

    document.addEventListener("keydown", event => {
        if (event.key === "Escape") closeMenu();
    });

    document.addEventListener("click", event => {
        if (
            navigation.classList.contains("active") &&
            !navigation.contains(event.target) &&
            !menuButton.contains(event.target)
        ) {
            closeMenu();
        }
    });

    window.addEventListener("resize", () => {
        if (window.innerWidth > 850) closeMenu();
    });
}

function initializeSmoothScroll() {
    $$('a[href^="#"]').forEach(link => {
        link.addEventListener("click", event => {
            const href = link.getAttribute("href");
            if (!href || href === "#") return;

            let target;
            try {
                target = $(href);
            } catch {
                return;
            }

            if (!target) return;

            event.preventDefault();
            target.scrollIntoView({
                behavior: prefersReducedMotion() ? "auto" : "smooth",
                block: "start"
            });
        });
    });
}


/* =====================================================
   04. LESSON & PROGRESS MANAGEMENT
===================================================== */

function isLessonCompleted(lessonId) {
    return appData.completedLessons.includes(String(lessonId));
}

function completeLesson(lessonId) {
    if (!lessonId) return;
    lessonId = String(lessonId);

    if (isLessonCompleted(lessonId)) return;

    appData.completedLessons.push(lessonId);
    saveAppData();
    updateProgress();
    updateCertificateAvailability();
    showMessage("Lesson completed successfully!");
}

function updateProgress() {
    const total = $$("[data-lesson-id]").length || CONFIG.totalLessons;
    const completed = Math.min(appData.completedLessons.length, total);
    const percentage = Math.round((completed / total) * 100);

    $$("[data-completed-count]").forEach(el => {
        el.textContent = completed;
    });

    $$("[data-total-count]").forEach(el => {
        el.textContent = total;
    });

    updateCircularProgress(percentage);
}

function updateCircularProgress(percentage) {
    const safePercentage = Math.max(0, Math.min(100, percentage));
    const circumference = 2 * Math.PI * 84; // r="84" -> ~527.79
    const offset = circumference - (safePercentage / 100) * circumference;

    $$("[data-progress-ring]").forEach(circle => {
        circle.setAttribute("aria-label", `Course progress: ${safePercentage} percent`);
        circle.classList.toggle("is-complete", safePercentage === 100);
    });

    $$("[data-progress-stroke]").forEach(stroke => {
        stroke.style.strokeDashoffset = offset.toFixed(2);
    });

    $$("[data-progress-value]").forEach(val => {
        val.textContent = `${safePercentage}%`;
    });
}

function initializeLessons() {
    $$("[data-lesson-id]").forEach(lesson => {
        const lessonId = lesson.dataset.lessonId;
        const button = $("[data-complete-lesson]", lesson);

        if (isLessonCompleted(lessonId)) {
            lesson.classList.add("completed");
            if (button) {
                button.textContent = "Completed ✓";
                button.disabled = true;
            }
        }

        if (!button) return;

        button.addEventListener("click", () => {
            completeLesson(lessonId);
            lesson.classList.add("completed");
            button.textContent = "Completed ✓";
            button.disabled = true;
        });
    });
}


/* =====================================================
   05. QUIZ SYSTEM
===================================================== */

function checkQuiz(questionElement) {
    const questionId = questionElement.dataset.questionId;
    const selected = $('input[type="radio"]:checked', questionElement);
    const feedback = $(".quiz-feedback", questionElement);

    if (!selected) {
        showMessage("Please select an answer first.");
        return;
    }

    const correctAnswer = questionElement.dataset.answer;
    const isCorrect = selected.value === correctAnswer;

    questionElement.classList.remove("quiz-correct", "quiz-incorrect");
    questionElement.classList.add(isCorrect ? "quiz-correct" : "quiz-incorrect");

    if (feedback) {
        feedback.textContent = isCorrect
            ? "Correct answer! Well done."
            : "Incorrect answer. Try again.";
        feedback.className = `quiz-feedback ${isCorrect ? "is-correct" : "is-incorrect"}`;
    }

    appData.quizResults[questionId] = {
        answer: selected.value,
        correct: isCorrect,
        date: new Date().toISOString()
    };

    saveAppData();
}

function initializeQuizzes() {
    $$("[data-quiz]").forEach(quiz => {
        const button = $("[data-check-answer]", quiz);
        if (!button) return;

        // Restore saved quiz state if previously answered
        const saved = appData.quizResults[quiz.dataset.questionId];
        if (saved && saved.answer) {
            const radio = $(`input[value="${saved.answer}"]`, quiz);
            if (radio) radio.checked = true;
        }

        button.addEventListener("click", () => checkQuiz(quiz));
    });
}


/* =====================================================
   06. VISUAL QUERY DEMO ANIMATION
===================================================== */

function initializeQueryDemo() {
    const editorWindow = $(".editor-window");
    if (!editorWindow) return;

    const lines = $$("[data-demo-line]", editorWindow);
    const execBar = $(".demo-execution", editorWindow);
    const execLabel = $(".demo-execution-label", editorWindow);

    if (!lines.length) return;

    lines.forEach(line => {
        const text = line.dataset.demoLine || "";
        const formatted = text.replace(/\b(SELECT|FROM|WHERE)\b/g, match =>
            `<span class="sql-${match.toLowerCase()}">${match}</span>`
        );
        line.innerHTML = formatted;
    });

    if (prefersReducedMotion() || !("IntersectionObserver" in window)) {
        editorWindow.classList.add("demo-complete", "is-revealed");
        if (execLabel) execLabel.textContent = "Query executed";
        return;
    }

    let hasPlayed = false;

    const observer = new IntersectionObserver(entries => {
        if (!entries[0].isIntersecting || hasPlayed) return;
        hasPlayed = true;
        observer.disconnect();

        if (execBar && execLabel) {
            execBar.classList.add("is-running");
            execLabel.textContent = "Running query";
        }

        setTimeout(() => {
            if (execBar && execLabel) {
                execBar.classList.remove("is-running");
                execLabel.textContent = "Query executed";
            }
            editorWindow.classList.add("is-revealed");
        }, 700);
    }, { threshold: 0.35 });

    observer.observe(editorWindow);
}


/* =====================================================
   07. SQLITE DATABASE ENGINE & PLAYGROUND
===================================================== */

let sqlModule = null;
let database = null;
let sqlReady = false;
let sqlInitializationPromise = null;

async function initializeSQL() {
    if (sqlReady && database) return true;
    if (sqlInitializationPromise) return sqlInitializationPromise;

    sqlInitializationPromise = (async () => {
        if (typeof window.initSqlJs !== "function") {
            console.error("SQLite library is not loaded.");
            showMessage("SQL engine library could not be found.");
            return false;
        }

        try {
            sqlModule = await window.initSqlJs({
                locateFile: file => `https://cdnjs.cloudflare.com/ajax/libs/sql.js/1.10.3/${file}`
            });

            database = new sqlModule.Database();
            resetSQLTables();
            sqlReady = true;

            $$("[data-sql-output]").forEach(output => {
                output.innerHTML = '<p class="sql-muted">SQL engine ready. Click "Run query" to test.</p>';
            });

            return true;
        } catch (error) {
            console.error("SQLite initialization failed:", error);
            database = null;
            sqlReady = false;
            showMessage("SQL engine could not be initialized.");
            return false;
        } finally {
            sqlInitializationPromise = null;
        }
    })();

    return sqlInitializationPromise;
}

function resetSQLTables() {
    if (!database) return;

    database.run("DROP TABLE IF EXISTS students;");
    database.run(`
        CREATE TABLE students (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            age INTEGER,
            course TEXT
        );
    `);
    database.run(`
        INSERT INTO students (name, age, course)
        VALUES
            ('Arun', 22, 'Python'),
            ('Priya', 21, 'SQL'),
            ('Kumar', 23, 'JavaScript'),
            ('Meena', 20, 'Python');
    `);
}

function executeSQL(query, outputElement) {
    if (!outputElement) return;

    if (!sqlReady || !database) {
        outputElement.innerHTML = '<p class="sql-muted">SQL engine is still loading…</p>';
        showMessage("Please wait for the SQL engine to load.");
        return;
    }

    if (!query || !query.trim()) {
        showMessage("Enter an SQL query first.");
        return;
    }

    try {
        const results = database.exec(query);

        if (!results.length) {
            outputElement.innerHTML = '<p class="sql-success">Query executed successfully (0 rows returned).</p>';
            return;
        }

        const fragment = document.createDocumentFragment();

        results.forEach(result => {
            const table = document.createElement("table");
            table.className = "sql-result-table";

            const thead = document.createElement("thead");
            const headerRow = document.createElement("tr");

            result.columns.forEach(column => {
                const th = document.createElement("th");
                th.textContent = column;
                headerRow.appendChild(th);
            });

            thead.appendChild(headerRow);
            table.appendChild(thead);

            const tbody = document.createElement("tbody");

            result.values.forEach(row => {
                const tr = document.createElement("tr");
                row.forEach(value => {
                    const td = document.createElement("td");
                    td.textContent = value === null ? "NULL" : String(value);
                    tr.appendChild(td);
                });
                tbody.appendChild(tr);
            });

            table.appendChild(tbody);
            fragment.appendChild(table);
        });

        outputElement.replaceChildren(fragment);
    } catch (error) {
        const errorElement = document.createElement("p");
        errorElement.className = "sql-error";
        errorElement.textContent = error.message;
        outputElement.replaceChildren(errorElement);
    }
}

function initializeSQLEditors() {
    const defaultQuery = "SELECT name, age\nFROM students\nWHERE age > 21;";

    $$("[data-sql-editor]").forEach(editor => {
        const input = $("[data-sql-input]", editor);
        const runButton = $("[data-run-sql]", editor);
        const resetButton = $("[data-reset-sql]", editor);
        const output = $("[data-sql-output]", editor);

        if (!input || !runButton || !output) return;

        runButton.addEventListener("click", () => executeSQL(input.value, output));

        if (resetButton) {
            resetButton.addEventListener("click", () => {
                resetSQLTables();
                input.value = defaultQuery;
                output.innerHTML = '<p class="sql-muted">Sample data reset.</p>';
                showMessage("Sample students table has been reset.");
            });
        }

        input.addEventListener("keydown", event => {
            if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
                event.preventDefault();
                executeSQL(input.value, output);
            }
        });
    });
}


/* =====================================================
   08. CERTIFICATE SYSTEM
===================================================== */

function updateCertificateAvailability() {
    const total = $$("[data-lesson-id]").length || CONFIG.totalLessons;
    const isCompletedAll = appData.completedLessons.length >= total;
    const button = $('[data-certificate-type="completion"]');
    const statusText = $("#certificate-status");

    if (button) {
        button.hidden = !isCompletedAll;
    }

    if (statusText) {
        statusText.textContent = isCompletedAll
            ? "All lessons completed! Your Course Completion Certificate is unlocked."
            : `Complete ${total - appData.completedLessons.length} more lesson(s) to unlock your certificate.`;
    }
}

function generateCertificate() {
    const total = $$("[data-lesson-id]").length || CONFIG.totalLessons;

    if (appData.completedLessons.length < total) {
        showMessage("Complete all lessons before generating your certificate.");
        return;
    }

    const studentName = prompt("Enter your full name for the certificate:");

    if (!studentName || !studentName.trim()) {
        showMessage("Please enter a valid name.");
        return;
    }

    const certificate = {
        id: "SQLU-" + Date.now(),
        name: studentName.trim(),
        date: new Date().toLocaleDateString("en-IN"),
        course: "SQL Fundamentals"
    };

    appData.certificates.push(certificate);
    if (!saveAppData()) return;

    renderCertificate(certificate);
}

function renderCertificate(certificate) {
    const certificateWindow = window.open("", "_blank");

    if (!certificateWindow) {
        showMessage("Please allow pop-ups to view and print your certificate.");
        return;
    }

    const safeName = escapeHTML(certificate.name);
    const safeDate = escapeHTML(certificate.date);
    const safeId = escapeHTML(certificate.id);
    const safeCourse = escapeHTML(certificate.course);

    certificateWindow.document.write(`
        <!DOCTYPE html>
        <html lang="en">
        <head>
            <meta charset="UTF-8">
            <meta name="viewport" content="width=device-width">
            <title>SQL University Certificate</title>
            <style>
                body {
                    font-family: Georgia, serif;
                    background: #FFF7EF;
                    padding: 30px;
                    text-align: center;
                    color: #24332D;
                }
                .certificate {
                    max-width: 850px;
                    margin: 30px auto;
                    padding: 65px 35px;
                    background: #FFFFFF;
                    border: 12px double #245747;
                    outline: 2px solid #8FAF91;
                    outline-offset: -22px;
                }
                .eyebrow {
                    font-family: sans-serif;
                    font-size: 12px;
                    font-weight: 700;
                    letter-spacing: 3px;
                    color: #245747;
                }
                h1 {
                    color: #193D32;
                    font-size: 42px;
                    margin: 15px 0;
                }
                .student {
                    font-size: 34px;
                    color: #245747;
                    border-bottom: 1px solid #8FAF91;
                    display: inline-block;
                    padding: 10px 35px;
                    margin: 15px 0;
                }
                .course {
                    font-size: 24px;
                    color: #193D32;
                }
                .details {
                    margin-top: 40px;
                    font-size: 14px;
                    color: #68766F;
                }
                button {
                    margin-top: 25px;
                    padding: 12px 28px;
                    background: #245747;
                    color: white;
                    border: 0;
                    border-radius: 50px;
                    font-weight: bold;
                    cursor: pointer;
                }
                @media print {
                    body { background: white; padding: 0; }
                    .certificate { margin: 0; min-height: 620px; }
                    button { display: none; }
                }
            </style>
        </head>
        <body>
            <div class="certificate">
                <p class="eyebrow">SQL UNIVERSITY</p>
                <h1>Certificate of Completion</h1>
                <p>This certificate is proudly presented to</p>
                <h2 class="student">${safeName}</h2>
                <p>For successfully completing all structured lessons in</p>
                <h2 class="course">${safeCourse}</h2>
                <div class="details">
                    <p>Date: ${safeDate}</p>
                    <p>Certificate ID: ${safeId}</p>
                </div>
                <button onclick="window.print()">Print / Save as PDF</button>
            </div>
        </body>
        </html>
    `);

    certificateWindow.document.close();
}

function initializeCertificate() {
    updateCertificateAvailability();

    const button = $('[data-certificate-type="completion"]');
    if (button) {
        button.addEventListener("click", generateCertificate);
    }
}


/* =====================================================
   09. SMOOTH ROADMAP SCROLL PROGRESS
===================================================== */

function initializeRoadmapProgress() {
    const roadmap = $(".roadmap");
    if (!roadmap) return;

    const items = $$(".roadmap-item", roadmap);
    if (!items.length) return;

    if (prefersReducedMotion()) {
        roadmap.style.setProperty("--roadmap-progress", "1");
        return;
    }

    let ticking = false;

    function updateRoadmapProgress() {
        ticking = false;

        const rect = roadmap.getBoundingClientRect();
        const startOffset = window.innerHeight * 0.65;
        const totalHeight = Math.max(1, rect.height - 60);
        const scrolled = startOffset - (rect.top + 30);

        const progress = Math.max(0, Math.min(1, scrolled / totalHeight));
        roadmap.style.setProperty("--roadmap-progress", progress.toFixed(4));
    }

    function onScroll() {
        if (!ticking) {
            requestAnimationFrame(updateRoadmapProgress);
            ticking = true;
        }
    }

    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    updateRoadmapProgress();
}


/* =====================================================
   10. GLOBAL SCROLL REVEAL (Synced with CSS v3)
===================================================== */

function initializeScrollReveal() {
    if (prefersReducedMotion() || !("IntersectionObserver" in window)) return;

    const targets = $$(
        ".section-heading, .feature-card, .about-content, .roadmap-item, " +
        ".lesson-content, .lesson-preview, .progress-content, .progress-preview, " +
        ".application-card, .certificate-card, .faq-item"
    );

    if (!targets.length) return;

    document.body.classList.add("motion-ready");

    const observer = new IntersectionObserver((entries, activeObserver) => {
        entries.forEach(entry => {
            if (!entry.isIntersecting) return;
            entry.target.classList.add("motion-visible");
            activeObserver.unobserve(entry.target);
        });
    }, {
        threshold: 0.12,
        rootMargin: "0px 0px -35px 0px"
    });

    targets.forEach((element, index) => {
        element.classList.add("motion-reveal");
        element.style.setProperty("--motion-delay", `${(index % 4) * 60}ms`);
        observer.observe(element);
    });
}


/* =====================================================
   11. STUDY TIME & YEAR
===================================================== */

let studyStartTime = Date.now();

function saveStudyTime() {
    const now = Date.now();
    const elapsedSeconds = Math.floor((now - studyStartTime) / 1000);
    if (elapsedSeconds <= 0) return;

    appData.totalStudyTime += elapsedSeconds;
    studyStartTime = now;
    saveAppData();
}

function initializeStudyTime() {
    const yearEl = $("#currentYear");
    if (yearEl) yearEl.textContent = new Date().getFullYear();

    window.addEventListener("pagehide", saveStudyTime);
    document.addEventListener("visibilitychange", () => {
        if (document.visibilityState === "hidden") saveStudyTime();
    });
}


/* =====================================================
   12. APPLICATION INITIALIZATION
===================================================== */

async function initializeApp() {
    initializeNavigation();
    initializeSmoothScroll();

    initializeLessons();
    initializeQuizzes();
    initializeCertificate();
    initializeStudyTime();

    updateProgress();
    initializeQueryDemo();
    initializeRoadmapProgress();
    initializeScrollReveal();

    initializeSQLEditors();
    await initializeSQL();
}

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initializeApp, { once: true });
} else {
    initializeApp();
}