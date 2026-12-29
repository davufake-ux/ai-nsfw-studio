"use strict";

const STORAGE_KEY = "ai_nsfw_settings";

const PRESETS = {
 ethnicity: ["europäisch", "asiatisch", "afrikanisch", "lateinamerikanisch", "indisch", "arabisch", "gemischt"],
 hairStyle: ["kurz", "lang und glatt", "lang und wellig", "lockig", "Ponytail", "Zopf", "Dutt", "Bob", "Pixie", "rasiert"],
 hairColor: ["schwarz", "braun", "dunkelblond", "blond", "platinblond", "rot", "kastanienbraun", "grau", "bunt gefärbt"],
 eyeColor: ["braun", "blau", "grün", "grau", "haselnuss", "bernstein"],
 bust: ["sehr klein", "klein", "mittel", "groß", "sehr groß"],
 bodyShape: ["schlank", "dünn", "athletisch", "kurvig", "hourglass", "mollig", "muskulös", "BBW"],
 outfit: ["nackt", "oben ohne", "schwarze Spitzenunterwäsche", "rote Dessous", "BH und Slip", "Bikini", "Latex-Outfit", "Bademantel", "elegantes Kleid", "Jeans und T-Shirt", "Sportkleidung", "Schuluniform"]
};

const MAPS = {
 ethnicity: {
 "europäisch": "european", "asiatisch": "asian", "afrikanisch": "african",
 "lateinamerikanisch": "latina", "indisch": "indian", "arabisch": "arabic",
 "gemischt": "mixed ethnicity"
 },
 hairStyle: {
 "kurz": "short hair", "lang und glatt": "long straight hair",
 "lang und wellig": "long wavy hair", "lockig": "curly hair",
 "Ponytail": "ponytail", "Zopf": "braided hair", "Dutt": "hair bun",
 "Bob": "bob cut", "Pixie": "pixie cut", "rasiert": "shaved head"
 },
 hairColor: {
 "schwarz": "black hair", "braun": "brown hair", "dunkelblond": "dark blonde hair",
 "blond": "blonde hair", "platinblond": "platinum blonde hair", "rot": "red hair",
 "kastanienbraun": "chestnut brown hair", "grau": "grey hair", "bunt gefärbt": "colorful dyed hair"
 },
 eyeColor: {
 "braun": "brown eyes", "blau": "blue eyes", "grün": "green eyes",
 "grau": "grey eyes", "haselnuss": "hazel eyes", "bernstein": "amber eyes"
 },
 bust: {
 "sehr klein": "very small breasts", "klein": "small breasts",
 "mittel": "medium breasts", "groß": "large breasts", "sehr groß": "huge breasts"
 },
 bodyShape: {
 "schlank": "slim body", "dünn": "skinny body", "athletisch": "athletic body",
 "kurvig": "curvy body", "hourglass": "hourglass figure", "mollig": "chubby body",
 "muskulös": "muscular body", "BBW": "bbw body"
 },
 outfit: {
 "nackt": "fully nude", "oben ohne": "topless",
 "schwarze Spitzenunterwäsche": "black lace lingerie", "rote Dessous": "red lingerie",
 "BH und Slip": "bra and panties", "Bikini": "bikini", "Latex-Outfit": "shiny latex outfit",
 "Bademantel": "bathrobe", "elegantes Kleid": "elegant dress",
 "Jeans und T-Shirt": "jeans and t-shirt", "Sportkleidung": "sportswear",
 "Schuluniform": "school uniform"
 }
};

const DEFAULTS = {
 backend: "pollinations",
 a1111Url: "http://192.168.1.100:7860",
 a1111Model: "",
 pollinationsModel: "flux",
 customUrl: "https://api.example.com/v1",
 customKey: "",
 customModel: "flux-dev",
 nsfw: true,
 quality: true,
 width: 832,
 height: 1216,
 steps: 28,
 cfg: 5.5,
 denoise: 0.55,
 sampler: "DPM++ 2M Karras"
};

let settings = {...DEFAULTS };
let mode = "text";
let initImageBase64 = null;
let resultBlob = null;
let busy = false;

const $ = (id) => document.getElementById(id);

function loadSettings() {
 try {
 const raw = localStorage.getItem(STORAGE_KEY);
 if (raw) settings = {...DEFAULTS,...JSON.parse(raw) };
 } catch (error) {
 settings = {...DEFAULTS };
 }
}

function saveSettings() {
 try {
 localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
 } catch (error) {
 /* Speicher voll oder privater Modus */
 }
}

function fillSelects() {
 Object.keys(PRESETS).forEach((key) => {
 const select = $(key);
 if (!select) return;
 PRESETS[key].forEach((value) => {
 const option = document.createElement("option");
 option.value = value;
 option.textContent = value;
 select.appendChild(option);
 });
 });
}

function bindSettingsInputs() {
 const textFields = ["a1111Url", "a1111Model", "pollinationsModel", "customUrl", "customKey", "customModel", "sampler"];
 textFields.forEach((key) => {
 const element = $(key);
 if (!element) return;
 element.value = settings[key];
 element.addEventListener("input", () => {
 settings[key] = element.value;
 saveSettings();
 });
 });

 const rangeFields = ["width", "height", "steps", "cfg", "denoise"];
 rangeFields.forEach((key) => {
 const element = $(key);
 const label = $(key + "Value");
 if (!element) return;
 element.value = settings[key];
 if (label) label.textContent = settings[key];
 element.addEventListener("input", () => {
 settings[key] = Number(element.value);
 if (label) label.textContent = element.value;
 saveSettings();
 });
 });

 ["nsfw", "quality"].forEach((key) => {
 const element = $(key);
 if (!element) return;
 element.checked = settings[key];
 element.addEventListener("change", () => {
 settings[key] = element.checked;
 saveSettings();
 });
 });

 const backend = $("backend");
 backend.value = settings.backend;
 backend.addEventListener("change", () => {
 settings.backend = backend.value;
 saveSettings();
 checkBackendHints();
 });
}

function bindAttributeInputs() {
 Object.keys(PRESETS).forEach((key) => {
 const select = $(key);
 if (!select) return;
 select.addEventListener("change", updatePromptPreview);
 });
 $("age").addEventListener("input", () => {
 $("ageValue").textContent = $("age").value;
 updatePromptPreview();
 });
 $("extra").addEventListener("input", updatePromptPreview);
}

function buildPrompt() {
 const parts = [];
 parts.push(`photo of a ${$("age").value} year old woman`);
 parts.push(MAPS.ethnicity[$("ethnicity").value]);
 parts.push(MAPS.hairStyle[$("hairStyle").value]);
 parts.push(MAPS.hairColor[$("hairColor").value]);
 parts.push(MAPS.eyeColor[$("eyeColor").value]);
 parts.push(MAPS.bust[$("bust").value]);
 parts.push(MAPS.bodyShape[$("bodyShape").value]);
 parts.push(`wearing ${MAPS.outfit[$("outfit").value]}`);

 if (settings.nsfw) {
 parts.push("nsfw, detailed skin texture, natural skin, visible skin pores");
 }
 if (settings.quality) {
 parts.push("masterpiece, best quality, ultra detailed, sharp focus, 8k, professional photography, soft studio lighting, depth of field, film grain");
 }
 const extra = $("extra").value.trim();
 if (extra) parts.push(extra);

 return parts.filter(Boolean).join(", ");
}

function buildNegative() {
 const base = [
 "worst quality, low quality, lowres, blurry, jpeg artifacts",
 "deformed, bad anatomy, bad hands, extra fingers, missing fingers",
 "watermark, text, signature, logo, cropped, out of frame"
 ];
 if (settings.nsfw) base.push("censored, mosaic censorship, bar censor");
 const user = $("negative").value.trim();
 if (user) base.push(user);
 return base.join(", ");
}

function updatePromptPreview() {
 $("promptPreview").textContent = buildPrompt();
}

function setStatus(message, isError) {
 const status = $("status");
 if (!message) {
 status.classList.add("hidden");
 status.textContent = "";
 return;
 }
 status.textContent = message;
 status.classList.toggle("error", Boolean(isError));
 status.classList.remove("hidden");
}

function setBusy(value) {
 busy = value;
 $("generate").disabled = value;
 $("generate").textContent = value ? "Generiere…": "Generieren";
}

function isMixedContent() {
 return location.protocol === "https:" && settings.a1111Url.trim().startsWith("http://");
}

function checkBackendHints() {
 if (mode !== "image") return;
 if (settings.backend !== "a1111") {
 setStatus("Deepfake benötigt das A1111-Backend. In den Einstellungen umstellen.", true);
 return;
 }
 if (isMixedContent()) {
 setStatus("Achtung: HTTPS-Seite spricht HTTP-Server an. Safari blockt das meist. Nutze einen HTTPS-Tunnel (siehe Anleitung).", true);
 return;
 }
 setStatus("", false);
}

function base64ToBlob(base64, mime) {
 const cleaned = base64.includes("base64,") ? base64.split("base64,")[1]: base64;
 const binary = atob(cleaned);
 const bytes = new Uint8Array(binary.length);
 for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
 return new Blob([bytes], { type: mime });
}

function readFileAsDataUrl(file) {
 return new Promise((resolve, reject) => {
 const reader = new FileReader();
 reader.onload = () => resolve(reader.result);
 reader.onerror = () => reject(new Error("Bild konnte nicht gelesen werden."));
 reader.readAsDataURL(file);
 });
}

function loadImageElement(src) {
 return new Promise((resolve, reject) => {
 const image = new Image();
 image.onload = () => resolve(image);
 image.onerror = () => reject(new Error("Bildformat wird nicht unterstützt."));
 image.src = src;
 });
}

async function compressImage(file, maxSide = 1024, quality = 0.9) {
 const dataUrl = await readFileAsDataUrl(file);
 const image = await loadImageElement(dataUrl);
 const scale = Math.min(1, maxSide / Math.max(image.width, image.height));
 const width = Math.max(1, Math.round(image.width * scale));
 const height = Math.max(1, Math.round(image.height * scale));
 const canvas = document.createElement("canvas");
 canvas.width = width;
 canvas.height = height;
 const context = canvas.getContext("2d");
 context.drawImage(image, 0, 0, width, height);
 return canvas.toDataURL("image/jpeg", quality);
}

async function handleImagePick(event) {
 const input = event.target;
 const file = input.files && input.files[0];
 if (!file) return;
 try {
 setStatus("Bild wird vorbereitet…", false);
 const dataUrl = await compressImage(file);
 initImageBase64 = dataUrl;
 $("initPreview").src = dataUrl;
 $("initPreview").classList.remove("hidden");
 $("clearImage").classList.remove("hidden");
 setStatus("Bild übernommen. Jetzt generieren.", false);
 } catch (error) {
 initImageBase64 = null;
 setStatus(error.message || "Bild konnte nicht geladen werden.", true);
 } finally {
 input.value = "";
 }
}

function clearImage() {
 initImageBase64 = null;
 $("initPreview").src = "";
 $("initPreview").classList.add("hidden");
 $("clearImage").classList.add("hidden");
 setStatus("", false);
}

async function generateA1111(prompt, negative, isImg2Img) {
 const root = settings.a1111Url.trim().replace(/\/+$/, "");
 if (!root) throw new Error("A1111-URL ist leer. Bitte in den Einstellungen setzen.");

 const payload = {
 prompt,
 negative_prompt: negative,
 width: settings.width,
 height: settings.height,
 steps: settings.steps,
 cfg_scale: settings.cfg,
 sampler_name: settings.sampler,
 seed: -1,
 batch_size: 1,
 n_iter: 1,
 send_images: true,
 save_images: false
 };

 if (isImg2Img) {
 if (!initImageBase64) throw new Error("Kein Ausgangsbild vorhanden.");
 payload.init_images = [initImageBase64];
 payload.denoising_strength = settings.denoise;
 payload.resize_mode = 0;
 }

 if (settings.a1111Model.trim()) {
 payload.override_settings = { sd_model_checkpoint: settings.a1111Model.trim() };
 payload.override_settings_restore_afterwards = true;
 }

 const path = isImg2Img ? "/sdapi/v1/img2img": "/sdapi/v1/txt2img";

 let response;
 try {
 response = await fetch(root + path, {
 method: "POST",
 headers: { "Content-Type": "application/json" },
 body: JSON.stringify(payload)
 });
 } catch (error) {
 throw new Error(
 "Server nicht erreichbar. Prüfe: gleiches WLAN, --api --listen --cors-allow-origins=* gestartet, Firewall offen, HTTPS-Tunnel aktiv."
 );
 }

 const text = await response.text();
 if (!response.ok) throw new Error(`A1111-Fehler ${response.status}: ${text.slice(0, 200)}`);

 const data = JSON.parse(text);
 const image = data.images && data.images[0];
 if (!image) throw new Error("Antwort ohne Bilddaten.");
 return base64ToBlob(image, "image/png");
}

async function generatePollinations(prompt) {
 const params = new URLSearchParams({
 width: String(settings.width),
 height: String(settings.height),
 model: settings.pollinationsModel.trim() || "flux",
 nologo: "true",
 enhance: "false",
 private: "true"
 });
 const url = `https://image.pollinations.ai/prompt/${encodeURIComponent(prompt)}?${params}`;
 const response = await fetch(url);
 if (!response.ok) throw new Error(`Pollinations-Fehler ${response.status}`);
 return response.blob();
}

async function generateOpenAi(prompt) {
 const root = settings.customUrl.trim().replace(/\/+$/, "");
 if (!root) throw new Error("API-URL ist leer.");

 const headers = { "Content-Type": "application/json" };
 if (settings.customKey.trim()) headers.Authorization = `Bearer ${settings.customKey.trim()}`;

 const response = await fetch(`${root}/images/generations`, {
 method: "POST",
 headers,
 body: JSON.stringify({
 model: settings.customModel.trim() || "flux-dev",
 prompt,
 n: 1,
 size: `${settings.width}x${settings.height}`,
 response_format: "b64_json"
 })
 });

 const text = await response.text();
 if (!response.ok) throw new Error(`API-Fehler ${response.status}: ${text.slice(0, 200)}`);

 const data = JSON.parse(text);
 const item = data.data && data.data[0];
 if (!item || !item.b64_json) throw new Error("Antwort enthält kein b64_json.");
 return base64ToBlob(item.b64_json, "image/png");
}

async function generate() {
 if (busy) return;
 const isImg2Img = mode === "image";

 if (isImg2Img && !initImageBase64) {
 setStatus("Bitte zuerst ein Ausgangsbild auswählen.", true);
 return;
 }
 if (isImg2Img && settings.backend !== "a1111") {
 setStatus("Deepfake benötigt das A1111-Backend.", true);
 return;
 }

 setBusy(true);
 setStatus("Generierung läuft…", false);
 $("resultBlock").classList.add("hidden");

 try {
 const prompt = buildPrompt();
 const negative = buildNegative();

 let blob;
 if (settings.backend === "a1111") {
 blob = await generateA1111(prompt, negative, isImg2Img);
 } else if (settings.backend === "pollinations") {
 blob = await generatePollinations(prompt);
 } else {
 blob = await generateOpenAi(prompt);
 }

 resultBlob = blob;
 $("resultImage").src = URL.createObjectURL(blob);
 $("resultBlock").classList.remove("hidden");
 setStatus("", false);
 } catch (error) {
 setStatus(error.message || "Unbekannter Fehler.", true);
 } finally {
 setBusy(false);
 }
}

async function testConnection() {
 const root = settings.a1111Url.trim().replace(/\/+$/, "");
 if (!root) {
 setStatus("A1111-URL ist leer.", true);
 return;
 }
 setStatus("Teste Verbindung…", false);
 try {
 const response = await fetch(`${root}/sdapi/v1/sd-models`);
 if (!response.ok) throw new Error(`Status ${response.status}`);
 const models = await response.json();
 const names = models.map((model) => model.title || model.model_name).filter(Boolean);
 setStatus(
 names.length
 ? `Verbunden. ${names.length} Checkpoints gefunden. Erster: ${names[0]}`
: "Verbunden, aber keine Checkpoints installiert.",
 false
 );
 } catch (error) {
 setStatus(
 "Keine Verbindung. Prüfe URL, WLAN, --api --listen --cors-allow-origins=* und Firewall.",
 true
 );
 }
}

async function saveResult() {
 if (!resultBlob) return;
 const fileName = `ai_nsfw_${Date.now()}.png`;
 const url = URL.createObjectURL(resultBlob);
 const link = document.createElement("a");
 link.href = url;
 link.download = fileName;
 document.body.appendChild(link);
 link.click();
 link.remove();
 setTimeout(() => URL.revokeObjectURL(url), 10000);
 setStatus("Download gestartet. In der Dateien-App unter Downloads zu finden.", false);
}

async function shareResult() {
 if (!resultBlob) return;
 const file = new File([resultBlob], `ai_nsfw_${Date.now()}.png`, { type: "image/png" });
 if (navigator.canShare && navigator.canShare({ files: [file] })) {
 try {
 await navigator.share({ files: [file], title: "AI NSFW Studio" });
 return;
 } catch (error) {
 if (error.name === "AbortError") return;
 }
 }
 await saveResult();
}

function switchScreen(name) {
 document.querySelectorAll(".screen").forEach((screen) => screen.classList.remove("active"));
 document.querySelectorAll(".navBtn").forEach((button) => button.classList.remove("active"));
 $(`screen${name.charAt(0).toUpperCase()}${name.slice(1)}`).classList.add("active");
 document.querySelector(`.navBtn[data-screen="${name}"]`).classList.add("active");
 $("screenTitle").textContent = name === "settings" ? "Einstellungen": "AI NSFW Studio";
}

function switchMode(nextMode) {
 mode = nextMode;
 document.querySelectorAll(".tab").forEach((tab) => {
 tab.classList.toggle("active", tab.dataset.mode === nextMode);
 });
 $("imageBlock").classList.toggle("hidden", nextMode !== "image");
 checkBackendHints();
}

function init() {
 loadSettings();
 fillSelects();
 bindSettingsInputs();
 bindAttributeInputs();
 updatePromptPreview();

 $("pickImage").addEventListener("click", () => $("initInput").click());
 $("initInput").addEventListener("change", handleImagePick);
 $("clearImage").addEventListener("click", clearImage);
 $("generate").addEventListener("click", generate);
 $("saveResult").addEventListener("click", saveResult);
 $("shareResult").addEventListener("click", shareResult);
 $("testConnection").addEventListener("click", testConnection);
 $("togglePrompt").addEventListener("click", () => {
 const preview = $("promptPreview");
 const hidden = preview.classList.toggle("hidden");
 $("togglePrompt").textContent = hidden ? "Prompt anzeigen": "Prompt ausblenden";
 });

 document.querySelectorAll(".tab").forEach((tab) => {
 tab.addEventListener("click", () => switchMode(tab.dataset.mode));
 });
 document.querySelectorAll(".navBtn").forEach((button) => {
 button.addEventListener("click", () => switchScreen(button.dataset.screen));
 });

 if ("serviceWorker" in navigator) {
 window.addEventListener("load", () => {
 navigator.serviceWorker.register("sw.js").catch(() => {});
 });
 }
}

document.addEventListener("DOMContentLoaded", init);