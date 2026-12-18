# Paperpuff (fork local FR)

Fork personnel de [vmiguellima/paperpuff](https://github.com/vmiguellima/paperpuff) (licence MIT), adapté pour fonctionner **100 % en local**, **en français** et **avec Ollama**.

Paperpuff est une appli de bureau (Tauri v2 + Rust + React) pour construire un profil de carrière unique, puis générer un **CV général** ou un **CV adapté à chaque offre**, sans jamais inventer de compétence, d'employeur ou de date. Un module de **suivi de candidatures** est inclus.

---

## Ce qui change par rapport à l'original

| | Original | Ce fork |
| :--- | :--- | :--- |
| Moteur d'IA | OpenAI, ChatGPT (OAuth), Claude, Gemini, compatible OpenAI, hors ligne | **Ollama (local)** + moteur hors ligne uniquement |
| Moteur par défaut | OpenAI (connexion ChatGPT) | **Ollama** sur `http://localhost:11434/v1`, modèle `qwen2.5:7b` |
| Choix du modèle | Saisie manuelle | Bouton **« Détecter mes modèles Ollama »** (liste `ollama list`) |
| Mises à jour auto | Vérification GitHub au démarrage | **Supprimées** (aucun appel réseau au lancement) |
| Langue de l'interface | Anglais | **Français** (interface + messages d'erreur principaux) |
| Générateur de modèles hors ligne | Mots-clés anglais | Comprend aussi le **français** (« deux colonnes », « vert forêt », « aéré »…) |
| Build | Workflows macOS + Windows | `build-windows.bat` + workflow GitHub **Windows** |

Concrètement, les seules connexions réseau restantes sont :
- vers **Ollama sur ton PC** (`localhost:11434`) quand tu utilises l'IA ;
- vers **le site d'une offre d'emploi**, uniquement si tu colles son lien (sinon, colle le texte de l'offre).

Les anciens réglages éventuels pointant vers OpenAI/Claude/Gemini basculent automatiquement sur Ollama.

### Ce qui n'a pas changé
- Profil, candidatures et modèles chiffrés en **AES-256-GCM** dans une base SQLite locale ; la clé est rangée dans le **Gestionnaire d'identifiants Windows**.
- **Ancrage factuel** en Rust : chaque élément du CV adapté est relié à ton profil ; les exigences non couvertes sont listées à part dans « Vérification des faits ».
- Export **PDF vectoriel** (A4 / US Letter), modèles Classic Editorial et Modern Executive, studio de modèles.

### Limites connues
- Le **contenu du CV** (titres de sections dans l'aperçu et le PDF : « Experience », « Education »…) reste en anglais pour garder l'aperçu et le PDF identiques. Les textes que tu saisis (postes, résumés, sections personnalisées) restent évidemment en français.
- Les **catégories de compétences** (« Languages », « Tools & Infrastructure »…) et les **niveaux de langue** (« Native », « Fluent (C2) »…) restent en anglais : ce sont des valeurs stockées dans ton profil et utilisées par le moteur hors ligne.
- Les petits modèles (< 7B) produisent parfois un JSON invalide : en cas d'erreur, réessaie ou passe à un modèle plus gros. Le mode JSON d'Ollama est activé pour limiter ce problème.

---

## Prérequis (Windows)

1. **Ollama** : <https://ollama.com>, puis un modèle :
   ```powershell
   ollama pull qwen2.5:7b
   ```
   Autres bons choix : `llama3.1:8b`, `mistral`, `gemma3:12b` (ta RTX 4070 8 Go encaisse confortablement les modèles 7-8B).
2. Pour compiler : **Node.js 22 LTS**, **Rust** (rustup) et **Visual Studio Build Tools (C++)**. Le script ci-dessous propose de les installer via `winget`.
3. **WebView2** : déjà présent sur Windows 10/11.

---

## Installation

### Option A : compiler sur ton PC (recommandé)

```powershell
git clone https://github.com/sibylassana95/paperpuff.git
cd paperpuff
.\build-windows.bat
```

Le script :
1. vérifie Node, Rust et les Build Tools C++ (et propose de les installer avec `winget` si besoin) ;
2. affiche les modèles Ollama installés ;
3. lance `npm ci`, la vérification TypeScript et les tests ;
4. compile l'installeur et copie le `.exe` (NSIS) et le `.msi` dans le dossier **`installeurs\`**.

La première compilation Rust prend 10 à 20 minutes ; les suivantes sont beaucoup plus rapides.

Lance ensuite `installeurs\Paperpuff_0.5.1_x64-setup.exe`. L'installeur n'étant pas signé, Windows SmartScreen affichera « Windows a protégé votre ordinateur » : clique sur **Informations complémentaires → Exécuter quand même** (c'est ton propre build).

### Option B : compiler sur GitHub (sans rien installer)

Pousse le code sur ton fork, puis : **Actions → « Build Windows (fork local FR) » → Run workflow**. À la fin, télécharge l'artefact `paperpuff-fr-windows-x64` (contient le `.exe` et le `.msi`). Le workflow se lance aussi à chaque push sur `main`.

### Mode développement

```powershell
.\dev-windows.bat      # équivalent de : npm ci && npm run tauri dev
```

---

## Premier lancement

1. **Réglages** : vérifie que « Moteur actif » = **Ollama (local)**, clique sur **Détecter mes modèles Ollama**, choisis ton modèle, puis **Enregistrer les réglages**.
2. **Profil → Pré-remplir depuis un CV** : importe ton CV (PDF, DOCX, TXT, MD) ou colle-le. Vérifie chaque élément puis enregistre.
3. **Candidatures → Nouvelle candidature** : colle le lien de l'offre (ou son texte), confirme les compétences proposées, puis **Générer le CV adapté**.
4. **CV général** : exporte un CV sans offre ciblée, sans IA.

Sans Ollama, choisis **Moteur hors ligne intégré (sans IA)** : l'import de CV, l'adaptation et le générateur de modèles fonctionnent par mots-clés, sans réseau.

---

## Pousser ces changements sur ton fork

Le zip contient déjà le dépôt Git de ton fork (`.git`), avec toutes les modifications prêtes mais **pas encore commitées**. Depuis le dossier décompressé :

```powershell
git status                                  # vérifie la liste des fichiers modifiés
git checkout -b fork-local-fr
git add -A
git commit -m "Fork local FR : Ollama par défaut, interface en français, retrait du cloud, build Windows"
git push -u origin fork-local-fr
```

Ouvre ensuite une Pull Request `fork-local-fr → main` **sur ton fork**. Attention à bien choisir `sibylassana95/paperpuff` comme base, et non le dépôt d'origine. Pour aller plus vite, tu peux aussi commiter directement sur `main` puis faire `git push`.

---

## Développement

```bash
npm ci
npm run typecheck && npm test          # 35 tests front
cd src-tauri && cargo test             # 44 tests Rust
npm run tauri dev
```

Structure utile :
- `src-tauri/src/ai/registry.rs` : moteurs d'IA enregistrés (Ollama + hors ligne).
- `src-tauri/src/ai/openai_compatible.rs` : client Ollama (API compatible OpenAI, mode JSON).
- `src-tauri/src/ai/chat_completions.rs` : appel `/chat/completions` et liste des modèles (`/models`).
- `src-tauri/src/services/settings_service.rs` : réglages par défaut et migration des anciens réglages cloud.
- `src-tauri/src/ai/local_extractive.rs` : moteur hors ligne (+ mots-clés de style français).

Les documents de `docs/` viennent du projet d'origine (en anglais) et décrivent l'architecture générale.

---

## Licence

MIT, comme le projet d'origine. Copyright des auteurs de Paperpuff ; modifications du fork par Lassana Siby.
