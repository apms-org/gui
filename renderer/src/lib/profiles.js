export const PROFILES = {
  standard: { id: "standard", name: "Standard", kdf: "Argon2id", time: 3, memory: 64, threads: 2, salt: 16, nonce: 12, cipher: "AES-256-GCM" },
  hardened: { id: "hardened", name: "Hardened", kdf: "Argon2id", time: 5, memory: 256, threads: 4, salt: 32, nonce: 12, cipher: "AES-256-GCM" },
  paranoid: { id: "paranoid", name: "Paranoid", kdf: "Argon2id", time: 6, memory: 512, threads: 4, salt: 32, nonce: 24, cipher: "XChaCha20-Poly1305" },
  legacy: { id: "legacy", name: "Legacy", kdf: "PBKDF2", time: 600000, memory: 0, threads: 1, salt: 16, nonce: 12, cipher: "AES-256-GCM" }
};
// The levels people pick from, weakest first. Legacy can only be set from the CLI.
export const LEVELS = ["standard", "hardened", "paranoid"];
export const CIPHERS = ["AES-256-GCM", "XChaCha20-Poly1305"];
// The same rule as pm setup (RecommendProfileForSystem in CLI/src/system_profile.go).
export const recommendedLevel = (ramGB = navigator.deviceMemory ? Math.max(navigator.deviceMemory, 8) : 16, cores = navigator.hardwareConcurrency || 8) => (ramGB >= 16 && cores >= 8 ? "paranoid" : ramGB >= 8 && cores >= 4 ? "hardened" : "standard");
// Roughly how long an unlock takes. Argon2 time grows with passes x memory;
// extra threads help, but less than one for one. Real unlocks on an Apple
// silicon Mac measured 0.2s, 0.5s and 1.1s for the three levels.
const unlockSeconds = (p) => (p.kdf === "PBKDF2" ? 0.4 : (p.time * p.memory) / Math.sqrt(p.threads) / 640);
export const unlockTime = (p) => { const s = unlockSeconds(p); return "about " + (s < 1 ? Math.max(0.1, Math.round(s * 10) / 10) : Math.round(s)) + "s"; };
export const isSlow = (p) => unlockSeconds(p) > 2.5;
export const describe = (p) => p.kdf === "PBKDF2" ? "PBKDF2 | " + p.time.toLocaleString() + " iterations" : p.kdf + " | t=" + p.time + " | " + p.memory + " MiB | p=" + p.threads;
export const PASSWORD_RULES = [
  { id: "len", label: "At least 8 characters", test: (s) => s.length >= 8 },
  { id: "upper", label: "An uppercase letter", test: (s) => /[A-Z]/.test(s) },
  { id: "lower", label: "A lowercase letter", test: (s) => /[a-z]/.test(s) },
  { id: "digit", label: "A number", test: (s) => /[0-9]/.test(s) },
  { id: "symbol", label: "A symbol from !@#$%^&*()-_=+", test: (s) => /[!@#$%^&*()\-_=+]/.test(s) }
];
