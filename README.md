# ShowGN AdK web demo (static)
Static GitHub Pages site: the IkkiTosen v2.0.2 ShowGN interface (unmodified) running on a published data set of AdK single-chain designs (401 sequences, 1,203 AlphaFold 3 structures). No server is used; analyses (logo, consensus, ESM-PCA, RMSD/superposition, structure PCA, statistics, exports) run in your browser. UMAP / t-SNE / CLANS-style maps and all structures are precomputed.
## Deploy
Copy the folder contents to the root of the Pages branch (or a sub-folder); all URLs are relative, so https://ACCOUNT.github.io/ and https://ACCOUNT.github.io/REPOSITORY/ both work. Keep `.nojekyll`. Do not rename files in data/.
## Local test
`python3 -m http.server 8765 --bind 127.0.0.1` in this folder, then open http://127.0.0.1:8765/ (a plain static server is all that is needed).
## Contents
index.html + UI files (IkkiTosen v2.0.2), demo_*.js/css and adk_*.js (replay layer and analysis overlay), workers (adk_worker.js), data/api (recorded replay for the UI), data/bundle (manifest, tables, embeddings, structures, references, checksums, provenance).
## Terms
AlphaFold 3 outputs: see AF3_OUTPUT_TERMS_NOTICE.txt (non-commercial, citation required). Other notices: THIRD_PARTY_NOTICES.txt, LICENSE.


## r4 changes (2026-12-05)
- **Structure compare titles**: the title buttons were computed as `position:relative` and flowed out of their windows (e.g. 25 picked structures). `viewer.js` now sets `position:absolute` on them (one-line change in the v2.0.2 viewer; nothing else in the viewer was touched). Verified: every title sits 10 px inside the top-left corner of its window for 1-100 picked structures, after resize, rotation, zoom and tab switches. The 12-window limit and the gallery are unchanged.
- **CLANS / Sequence logo / Cluster / subset selection** (Ensemble suite) now work: the answers of a real IkkiTosen v2 server were recorded on the 1,203 models and are replayed for exactly the recorded settings (CLANS: k-mer graph, 2D/3D, 5 settings + seeds; Cluster: 10 settings; Logo: 12 settings; Select/Benchmark: recorded combinations). BLAST+ was not available on the recording host, so the BLAST similarity is not recorded (the k-mer option is preselected; the BLAST option answers with an explanation). Other settings and sub-selections answer "Not available in the web demo".
- **SomaTO**: RMSD (whole system and each peptide), RMSF (CA, all atoms, each peptide), hydrogen-bond contacts, peptide-pair centre distance and a pore profile were recorded for the two CCTM systems; unrecorded atom selections are refused.
- **Data Load popup**: choosing ShowGN or SomaTO on the opening page first shows what the data are and how they were made (images drawn from the structures in this demo); the small replay files are prefetched while it is open; nothing is loaded until "Load Demo Data".
- Not done: BLAST-based CLANS, hosting the data on a separate server (all data are bundled), licence of the data (undecided), exact ProteinMPNN version (not recorded).
