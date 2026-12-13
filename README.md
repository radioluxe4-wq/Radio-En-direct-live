# OndeLive — Radio Mondiale, Actualités & Enregistreur MP3

Application web minimaliste et responsive (mobile, tablette, ordinateur) permettant d'écouter les grandes radios d'actualités françaises et internationales, d'explorer des milliers de stations via l'annuaire Radio Browser, d'ajouter ses propres flux, et d'enregistrer/télécharger le direct en véritable fichier `.mp3`.

## Fonctionnalités

- **Radios d'actualités & généralistes** : France Info, France Inter, RFI Monde, RFI Afrique, RTL, Europe 1, RMC, BFM Business, France Culture, RTBF La Première, RTS La 1ère, Medi 1, ICI Première, BBC World Service, NPR, Al Jazeera, Deutschlandfunk, Rai Radio 1, Cadena SER, FIP, TSF Jazz…
- **Annuaire mondial en direct** : recherche parmi des milliers de radios par pays, langue ou thématique.
- **Lecteur moderne & visualiseur temps réel** : spectre audio Web Audio API (`Canvas`) fluide avec support MP3, AAC et HLS (`.m3u8`).
- **Enregistrement & téléchargement MP3** : encodage audio en direct au format `.mp3` (`@breezystack/lamejs`), sauvegarde locale dans IndexedDB, réécoute, renommage et téléchargement en un clic.
- **Thème clair / sombre** et design adaptatif sans installation.

## Déploiement sur GitHub & Vercel

1. Poussez ce dépôt sur GitHub :
   ```bash
   git init
   git add .
   git commit -m "Initial commit OndeLive"
   git branch -M main
   git remote add origin <URL_DE_VOTRE_REPO_GITHUB>
   git push -u origin main
   ```
2. Importez le dépôt dans **Vercel** :
   - **Framework Preset** : Vite
   - **Build Command** : `npm run build`
   - **Output Directory** : `dist`
   - Les fonctions Edge `/api/stream.ts` et `/api/radios.ts` ainsi que `vercel.json` sont automatiquement pris en charge par Vercel sans configuration supplémentaire.

## Développement local

```bash
npm install
npm run dev
```
