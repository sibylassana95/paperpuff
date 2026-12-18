# Paperpuff (fork local FR)

Fork de [vmiguellima/paperpuff](https://github.com/vmiguellima/paperpuff) (licence MIT), adapté pour fonctionner **100 % en local**, **en français** et **avec Ollama**.

Paperpuff est une application de bureau (Tauri v2 + Rust + React) qui permet de construire un profil de carrière unique, puis de générer un **CV général** ou un **CV adapté à chaque offre d'emploi**, sans jamais inventer de compétence, d'employeur ou de date. Un module de **suivi de candidatures** est inclus.

---

## Différences avec le projet d'origine

| | Projet d'origine | Ce fork |
| :--- | :--- | :--- |
| Moteurs d'IA | OpenAI, ChatGPT (OAuth), Claude, Gemini, compatible OpenAI, hors ligne | **Ollama (local)** et moteur hors ligne uniquement |
| Moteur par défaut | OpenAI (connexion ChatGPT) | **Ollama** sur `http://localhost:11434/v1`, modèle `qwen2.5:7b` |
| Choix du modèle | Saisie manuelle | Bouton **« Détecter mes modèles Ollama »** |
| Mises à jour automatiques | Vérification GitHub au démarrage | **Supprimées** (aucun appel réseau au lancement) |
| Langue de l'interface | Anglais | **Français** (interface et principaux messages d'erreur) |
| Générateur de modèles hors ligne | Mots-clés anglais | Comprend aussi le **français** (« deux colonnes », « vert forêt », « aéré »…) |
| Compilation | Workflows macOS + Windows | `build-windows.bat` et workflow GitHub **Windows** |

Les seules connexions réseau restantes sont :
- vers **Ollama sur la machine locale** (`localhost:11434`) lorsque l'IA est utilisée ;
- vers **le site d'une offre d'emploi**, uniquement si son lien est collé (le texte de l'offre peut aussi être collé directement).

Les anciens réglages pointant vers OpenAI, Claude ou Gemini basculent automatiquement sur Ollama.

### Fonctionnalités conservées
- Profil, candidatures et modèles chiffrés en **AES-256-GCM** dans une base SQLite locale ; la clé est stockée dans le gestionnaire d'identifiants du système (Gestionnaire d'identifiants Windows, Trousseau macOS, Secret Service Linux).
- **Ancrage factuel** en Rust : chaque élément du CV adapté est relié au profil ; les exigences non couvertes sont listées à part dans l'onglet « Vérification des faits ».
- Export **PDF vectoriel** (A4 / US Letter), modèles Classic Editorial et Modern Executive, studio de personnalisation des modèles.

### Limites connues
- Les **titres de sections du CV** (dans l'aperçu et le PDF : « Experience », « Education »…) restent en anglais afin de garder l'aperçu et le PDF identiques. Le contenu saisi par l'utilisateur (postes, résumés, sections personnalisées) apparaît tel quel.
- Les **catégories de compétences** (« Languages », « Tools & Infrastructure »…) et les **niveaux de langue** (« Native », « Fluent (C2) »…) restent en anglais : ce sont des valeurs stockées dans le profil et utilisées par le moteur hors ligne.
- Les petits modèles (moins de 7B paramètres) produisent parfois un JSON invalide. Le mode JSON d'Ollama est activé pour limiter ce problème ; en cas d'erreur, réessayer ou utiliser un modèle plus grand.

---

## Prérequis (Windows)

1. **Ollama** : <https://ollama.com>, puis un modèle :
   ```powershell
   ollama pull qwen2.5:7b
   ```
   Autres choix possibles : `llama3.1:8b`, `mistral`, `gemma3:12b`, selon la mémoire disponible (une carte graphique de 8 Go fait tourner confortablement les modèles 7-8B).
2. Pour compiler : **Node.js 22 LTS**, **Rust** (rustup) et **Visual Studio Build Tools (C++)**. Le script de compilation propose de les installer via `winget`.
3. **WebView2** : déjà présent sur Windows 10 et 11.

---

## Installation

### Option A : télécharger un build GitHub

Sur la page **Actions** du dépôt, ouvrir la dernière exécution réussie de **« Build Windows (fork local FR) »** et télécharger l'artefact `paperpuff-fr-windows-x64` (il contient le `.exe` et le `.msi`).

### Option B : compiler localement

```powershell
git clone https://github.com/sibylassana95/paperpuff.git
cd paperpuff
.\build-windows.bat
```

Le script :
1. vérifie Node.js, Rust et les Build Tools C++ (et propose de les installer avec `winget` si besoin) ;
2. affiche les modèles Ollama installés ;
3. lance `npm ci`, la vérification TypeScript et les tests ;
4. compile l'installeur et copie le `.exe` (NSIS) et le `.msi` dans le dossier **`installeurs\`**.

La première compilation Rust prend 10 à 20 minutes ; les suivantes sont nettement plus rapides.

### Option C : compiler sur GitHub depuis un fork

Après avoir forké le dépôt :
1. Ouvrir l'onglet **Actions** et, si GitHub l'indique, activer les workflows (« I understand my workflows, go ahead and enable them »).
2. Sélectionner **« Build Windows (fork local FR) »** puis **Run workflow** sur la branche `main`. Le workflow se lance aussi automatiquement à chaque push sur `main`.
3. Télécharger l'artefact `paperpuff-fr-windows-x64` à la fin de l'exécution.

### Avertissement SmartScreen

L'installeur n'est pas signé. Au lancement, Windows SmartScreen peut afficher « Windows a protégé votre ordinateur » : cliquer sur **Informations complémentaires → Exécuter quand même**.

---

## Premier lancement

1. **Réglages** : vérifier que le moteur actif est **Ollama (local)**, cliquer sur **Détecter mes modèles Ollama**, choisir un modèle, puis **Enregistrer les réglages**.
2. **Profil → Pré-remplir depuis un CV** : importer un CV (PDF, DOCX, TXT, MD) ou coller son texte, vérifier chaque élément puis enregistrer.
3. **Candidatures → Nouvelle candidature** : coller le lien (ou le texte) d'une offre, confirmer les compétences proposées, puis **Générer le CV adapté**.
4. **CV général** : exporter un CV sans offre ciblée, sans IA.

Sans Ollama, sélectionner **Moteur hors ligne intégré (sans IA)** : l'import de CV, l'adaptation et le générateur de modèles fonctionnent alors par mots-clés, sans réseau.

---

## Développement

```bash
npm ci
npm run typecheck && npm test          # tests front (Vitest)
cd src-tauri && cargo test             # tests Rust
cd .. && npm run tauri dev             # ou .\dev-windows.bat sous Windows
```

Fichiers utiles :
- `src-tauri/src/ai/registry.rs` : moteurs d'IA enregistrés (Ollama + hors ligne).
- `src-tauri/src/ai/openai_compatible.rs` : client Ollama (API compatible OpenAI, mode JSON).
- `src-tauri/src/ai/chat_completions.rs` : appel `/chat/completions` et liste des modèles (`/models`).
- `src-tauri/src/services/settings_service.rs` : migration des anciens réglages cloud et détection des modèles locaux.
- `src-tauri/src/domain/settings.rs` : réglages par défaut.
- `src-tauri/src/ai/local_extractive.rs` : moteur hors ligne (dont les mots-clés de style en français).
- `.github/workflows/build-windows.yml` : tests et compilation de l'installeur Windows.

Les documents du dossier `docs/` proviennent du projet d'origine (en anglais) et décrivent l'architecture générale.

---

## Licence

MIT, comme le projet d'origine. Voir [LICENSE](LICENSE).
