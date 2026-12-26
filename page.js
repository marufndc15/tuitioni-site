"use strict";

// The colour, the language, the cap of the app's icon and the number of the newest version.

const root = document.documentElement;
const remembered = (key) => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null; // Some browsers keep nothing for some sites.
  }
};
const remember = (key, value) => {
  try {
    localStorage.setItem(key, value);
  } catch { /* It looks the same until the page is closed. */ }
};

const PALETTES = ["burgundy", "deep-purple", "sierra-blue", "pacific-blue", "alpine-green", "titanium"];
const scene = dotScenes(document.querySelector("#scene"), { isLamp: true, first: 0 });

function setPalette(name) {
  root.dataset.palette = PALETTES.includes(name) ? name : "pacific-blue";
  colorsChanged++;
  scene.redraw();
}

const languageButton = document.querySelector(".language");

function setLanguage(language) {
  root.lang = language;
  root.dataset.language = language;
  languageButton.setAttribute("aria-checked", String(language === "en"));
  languageButton.setAttribute("aria-label", language === "en" ? "Language: English" : "ভাষা: বাংলা");
  document.querySelector(".palette").setAttribute("aria-label", language === "en" ? "Change the colour" : "রং বদলান");
}

document.querySelector(".palette").addEventListener("click", () => {
  const next = PALETTES[(PALETTES.indexOf(root.dataset.palette) + 1) % PALETTES.length];
  remember("palette", next);
  setPalette(next);
});
languageButton.addEventListener("click", () => {
  const next = root.dataset.language === "bn" ? "en" : "bn";
  remember("language", next);
  setLanguage(next);
});
setPalette(remembered("palette"));
setLanguage(remembered("language") === "en" ? "en" : "bn");

/** The cap out of the app's icon, in the ring that shows how far the classes are. A tap throws it. */
function cap(svg) {
  const [done, hat, tassel, sparks] = ["#done", "#cap", "#tassel", "#sparks"].map((name) => svg.querySelector(name));
  const ROUND = TURN * 30.4;
  let tilt = 0;
  let wanted = 0;
  let threw = -Infinity;

  function draw(time) {
    const since = max(0, time - threw);
    const flight = part(since, 0, 1.3);
    const high = thrown(flight);
    const calm = Math.exp(-since * 0.8);
    tilt += (wanted - tilt) * 0.06;
    const full = 0.7 + sin(time * 0.6) * 0.05;
    const filled = full + (1 - full) * soft(part(since, 0, 0.9)) * (1 - soft(part(since, 1.8, 3)));
    done.setAttribute("stroke-dasharray", `${(ROUND * filled).toFixed(2)} ${(ROUND * 2).toFixed(2)}`);
    const turn = tilt + sin(time * 0.9) * 2 + soft(flight) * 360;
    hat.setAttribute("transform", `translate(0 ${(sin(time * 1.3) * 0.9 - high * 24).toFixed(2)}) rotate(${turn.toFixed(2)} 50 49)`);
    tassel.setAttribute("transform", `rotate(${(sin(time * 2.1) * (6 + calm * 22) - tilt).toFixed(2)} 69.4 45.4)`);
    [...sparks.children].forEach((spark, i) => {
      const angle = i * TURN / sparks.children.length;
      const far = 36 + part(since, 0, 1.4) * 14;
      spark.setAttribute("cx", (50 + cos(angle) * far).toFixed(2));
      spark.setAttribute("cy", (50 + sin(angle) * far).toFixed(2));
      spark.setAttribute("opacity", (since < 1.4 ? sin(since / 1.4 * Math.PI) : 0).toFixed(2));
    });
  }

  addEventListener("pointermove", (event) => { wanted = (event.clientX / innerWidth - 0.5) * 16; }, { passive: true });
  svg.addEventListener("click", () => { threw = performance.now() / 1000; });
  if (isStill) draw(1.2); else moving.add(draw);
}
cap(document.querySelector("#cap-ring"));

// The number of the build is the version that people can compare: every newer one is higher.
// The page is complete without this line, so a failure needs no message.
fetch("https://api.github.com/repos/marufndc15/tuitioni-site/releases/latest")
  .then((answer) => (answer.ok ? answer.json() : Promise.reject(new Error(String(answer.status)))))
  .then(({ tag_name: tag, assets }) => {
    const version = tag.replace(/^v/, "");
    const megabytes = (assets.find(({ name }) => name === "tuitioni.apk").size / 1e6).toFixed(0);
    const line = document.querySelector("#release");
    line.querySelector("[lang=bn]").textContent = `ভার্সন ${version} · ${megabytes} MB · Android 7 বা নতুন`;
    line.querySelector("[lang=en]").textContent = `Version ${version} · ${megabytes} MB · Android 7 or newer`;
  })
  .catch(() => {});
