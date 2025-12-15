# Automated Interview Analysis System
Sistem Penilaian Interview Berbasis Speech-to-Text dan Large Language Model (LLM)

## Gambaran Umum

Proyek ini mengimplementasikan Minimum Viable Product (MVP) untuk analisis otomatis video interview teknis. Sistem menerima rekaman video interview sebagai input dan menghasilkan laporan penilaian interview terstruktur berdasarkan rubrik yang telah ditentukan.

Solusi ini dirancang untuk kebutuhan penilaian internal dan mengikuti alur interview yang digunakan dalam program sertifikasi Dicoding.

## Hasil yang Diharapkan

1. Sistem MVP
   - Menerima file video interview dari Google Drive URL melalui payload JSON
   - Menghasilkan transkripsi interview menggunakan Whisper Large
   - Melakukan evaluasi jawaban kandidat secara otomatis dengan LLM
   - Menghasilkan laporan penilaian dalam format JSON

2. Dokumentasi Teknis & Panduan Penggunaan
   - Penjelasan pipeline pemrosesan end-to-end
   - Deskripsi model dan dependensi
   - Informasi lisensi, dataset, dan kepatuhan

## Pipeline Sistem

### 1. Input: Payload JSON
Sistem menerima input berupa file JSON dengan struktur berikut:
```
/kaggle/input/payload/payload.json
{
  "reviewChecklists": {
    "interviews": [
      {
        "positionId": 1,
        "isVideoExist": true,
        "recordedVideoUrl": "https://drive.google.com/file/d/...",
        "question": "..."
      }
    ]
  }
}
```

### 2. Ekstraksi Video ke Audio
- Input: Video interview format .webm dari Google Drive
- Output: File audio .wav (mono, 16 kHz)
- Tool: ffmpeg melalui imageio_ffmpeg.get_ffmpeg_exe()
- Konversi command: `ffmpeg -y -i input.webm -ac 1 -ar 16000 -acodec pcm_s16le output.wav`
- Lokasi output: /kaggle/working/audio/

### 3. Adaptive Audio Preprocessing
Audio diproses menggunakan pipeline adaptif berdasarkan karakteristik sinyal:

Metrik Analisis:
- RMS (Root Mean Square - energi sinyal)
- ZCR (Zero Crossing Rate - frekuensi perubahan tanda)
- Voiced Ratio (rasio frame yang mengandung suara)

Tahapan Preprocessing:
1. Load audio dengan torchaudio
2. Resampling ke 16 kHz
3. High-pass filtering (opsional, berdasarkan ZCR > 0.105)
4. Noise reduction dengan noisereduce (prop_decrease=0.08-0.12)
5. Peak normalization
6. Simpan ke: /kaggle/working/audio_clean/

### 4. Speech-to-Text (ASR) dengan Whisper
- Model: OpenAI Whisper Large (whisper.load_model("large"))
- Bahasa: Inggris
- Prompt konteks: "Write exactly what is spoken. Do not correct grammar, do not infer meaning. Context: technical research interview about machine learning, TensorFlow, Keras, CNNs, MobileNet, EfficientNet, VGG, SMOTE, MaxPooling, dropout, accuracy, validation loss."
- Konfigurasi:
  - language="en"
  - fp16=False
  - temperature=0
  - beam_size=5
  - condition_on_previous_text=False
  - no_speech_threshold=0.1

### 5. Post-processing Teks
Normalisasi teks untuk konsistensi:

Domain Normalization:
```
DOMAIN_EQUIVALENTS = {
    "maxpooling": ["maxpooling", "max pooling", "max-pooling", "MaxPooling", "Max Pooling"],
    "dataset": ["dataset", "data set", "data-set"],
    "datasets": ["datasets", "data sets", "data-sets"],
    "preprocessing": ["pre-processing"],
}
```

Filler Words Removal (opsional):
```
FILLERS = ["yeah", "ok", "okay", "um", "ah", "ahh", "ya", "yaa", "yea", "okey", "hmm", "emm", "owh", "oww", "uh"]
```

Processing Steps:
1. Token deduplication (collapse_duplicates_tokens)
2. Normalisasi istilah domain
3. Filler words removal (opsional, keep_fillers_for_evaluation=False)
4. Duplicate phrase removal dengan regex
5. Spacing cleanup

### 6. Evaluasi Kualitas Transkripsi (Opsional)
Jika ground truth tersedia (/kaggle/input/clean-gt/ground_truth.json):
- WER (Word Error Rate) menggunakan jiwer.wer()
- CER (Character Error Rate) menggunakan jiwer.cer()
- Word Accuracy = (1 - WER) * 100
- Char Accuracy = (1 - CER) * 100

Hasil evaluasi pada 5 sample:
- Average WER raw: 12.96%, post: 7.51% (penurunan 5.45%)
- Average CER raw: 7.64%, post: 4.10% (penurunan 3.54%)
- Average Word Accuracy raw: 87.04%, post: 92.49% (peningkatan 5.45%)
- Average Char Accuracy raw: 92.36%, post: 95.90% (peningkatan 3.54%)

### 7. Penilaian Interview dengan LLM
Model: Phi-3 Mini 4K Instruct
- Format: GGUF (quantization Q4)
- Path: /kaggle/input/phi-3-mini-4k-instruct-q4/Phi-3-mini-4k-instruct-q4.gguf
- Engine: llama-cpp-python
- Konfigurasi: n_ctx=4096, n_threads=8, verbose=False

Rubrik Penilaian (0-4):
Setiap dari 5 pertanyaan memiliki rubrik spesifik:
- Score 4: Respon lengkap dengan detail teknis, solusi konkret, demonstrasi pemahaman kuat
- Score 3: Respon baik dengan beberapa detail teknis
- Score 2: Respon umum dengan detail terbatas
- Score 1: Respon minimal atau tidak jelas
- Score 0: Tidak ada jawaban

Prompt Engineering:
```
You are a STRICT interview scoring system.
TASK: Evaluate the candidate answer using the rubric below.
RULES: Output ONE JSON object ONLY
Schema: {"score": 0, "reason": "clear rubric-based justification"}
```

### 8. Output Akhir
Format output JSON:
```
{
  "assessorProfile": {
    "id": 47,
    "name": "Auto Assessor LLM",
    "photoUrl": "none"
  },
  "decision": "Pass" atau "Need Human",
  "reviewedAt": "YYYY-MM-DD HH:MM:SS",
  "scoresOverview": {
    "project": 100,
    "interview": 85.0,
    "total": 95.5
  },
  "reviewChecklistResult": {
    "project": [],
    "interviews": {
      "minScore": 0,
      "maxScore": 4,
      "scores": [
        {"id": 1, "score": 3, "reason": "..."},
        {"id": 2, "score": 4, "reason": "..."}
      ]
    }
  },
  "Overall notes": "Summary singkat dari generate_overall_notes()"
}
```

Keputusan: Pass jika interview_score_100 >= 75, otherwise Need Human

## Dependensi Teknis

### Core Dependencies (sesuai notebook):
```
# Speech-to-Text
openai-whisper==20250625
torch==2.6.0+cu124
torchaudio==2.6.0+cu124

# Audio Processing
imageio-ffmpeg==0.6.0
noisereduce==3.0.3

# Text Processing & Evaluation
jiwer==4.0.0
pandas==1.5.3

# LLM Inference
llama-cpp-python==0.3.16
diskcache==5.6.3

# Utilities
scipy==1.15.3
numpy==1.26.4
```

### Instalasi di notebook:
```
!pip install git+https://github.com/openai/whisper.git
!pip install imageio-ffmpeg
!pip install torch torchaudio
!pip install jiwer 
!pip install noisereduce
!pip install llama-cpp-python
```

## Struktur File dan Folder

```
/kaggle/
├── input/
│   ├── payload/                 # Input dari sistem Dicoding
│   │   └── payload.json
│   ├── clean-gt/               # Ground truth untuk evaluasi (opsional)
│   │   └── ground_truth.json
│   └── phi-3-mini-4k-instruct-q4/
│       └── Phi-3-mini-4k-instruct-q4.gguf
├── working/
│   ├── videos/                 # Video yang diunduh dari Google Drive
│   │   ├── interview_question_1.webm
│   │   └── interview_question_2.webm
│   ├── audio/                  # Audio ekstrak mentah (.wav)
│   │   ├── interview_question_1.wav
│   │   └── interview_question_2.wav
│   ├── audio_clean/            # Audio setelah preprocessing
│   │   ├── interview_question_1.wav
│   │   └── interview_question_2.wav
│   ├── transcription_results_raw.json
│   ├── transcription_results_processed.json
│   └── hasil_penilaian.json    # Output akhir penilaian
```

## Konfigurasi Adaptive Audio Preprocessing

### Parameter Default:
- TARGET_SR = 16000 (sampling rate)
- FRAME_LEN = 2048 (panjang frame untuk voiced ratio)
- HOP_LEN = 512 (hop length untuk voiced ratio)

### Decision Logic (choose_pipeline):
```
if rms < 0.04:           # Audio lemah
    prop = 0.12, t_smooth = 70, f_smooth = 180
    
if zcr > 0.105:          # Banyak high-frequency noise
    hpf = True, hpf_cutoff = 120, prop = 0.10
    
if voiced < 0.57:        # Sedikit suara
    hpf = False, prop = 0.09
    
if rms < 0.04 and zcr > 0.105:  # Kombinasi kondisi
    hpf = True, hpf_cutoff = 100, prop = 0.11
```

## Alur Eksekusi di Notebook

1. Setup Environment & Import Libraries
2. Create Folders: VIDEO_FOLDER, AUDIO_FOLDER, CLEAN_AUDIO_FOLDER
3. Load payload.json
4. Download videos from Google Drive URLs
5. Convert videos to audio using ffmpeg
6. Load Whisper Large model (2.88GB)
7. Adaptive audio preprocessing untuk setiap file
8. Transcription dengan Whisper
9. Save raw transcription results
10. Post-processing text
11. Save processed transcription results
12. (Opsional) Evaluate with ground truth
13. Load Phi-3 Mini LLM model
14. Map questions from transcription results
15. Define scoring rubrics (5 questions)
16. Score each answer with LLM
17. Calculate total interview score
18. Generate overall notes
19. Save final assessment to hasil_penilaian.json

## Spesifikasi Model

### OpenAI Whisper Large:
- Size: 2.88GB
- Language: English
- Task: Automatic Speech Recognition
- Performance: WER ~7.51% setelah post-processing

### Phi-3 Mini 4K Instruct:
- Format: GGUF Q4 (quantized 4-bit)
- Context Length: 4096 tokens
- Size: ~2.2GB
- Provider: Microsoft
- License: MIT

## Metrik dan Evaluasi

### Sample Evaluation Results:
```
File: interview_question_1.wav
WER raw: 0.1163, post: 0.0775
CER raw: 0.0682, post: 0.0414
Word Accuracy raw: 88.37%, post: 92.25%
Char Accuracy raw: 93.18%, post: 95.86%

File: interview_question_5.wav (paling sulit)
WER raw: 0.1942, post: 0.0874
CER raw: 0.1395, post: 0.0693
Word Accuracy raw: 80.58%, post: 91.26%
Char Accuracy raw: 86.05%, post: 93.07%
```

## Validasi dan Error Handling

### Google Drive URL Conversion:
```python
def gdrive_to_direct(url):
    match = re.search(r"/d/([^/]+)", url)
    if not match:
        raise ValueError("Invalid Google Drive URL")
    return f"https://drive.google.com/uc?id={match.group(1)}&export=download"
```

### JSON Parsing Safety:
```python
def parse_json_safe(text):
    try:
        match = re.search(r'\{\s*"score"\s*:\s*[0-4]\s*,\s*"reason"\s*:\s*".*?"\s*\}', text, re.DOTALL)
        if not match:
            return None
        data = json.loads(match.group(0))
        return data
    except:
        return None
```

## Batasan dan Asumsi

1. Video harus dalam format .webm atau .mp4
2. Audio harus dalam bahasa Inggris
3. Koneksi internet diperlukan untuk download video dari Google Drive
4. Ground truth hanya untuk evaluasi, bukan untuk produksi
5. Model LLM memerlukan ~2.2GB memory
6. Whisper Large memerlukan ~3GB memory

## Lisensi dan Kepatuhan

### Dependencies Licenses:
- OpenAI Whisper: MIT License
- Torch: BSD-3-Clause
- Torchaudio: BSD-3-Clause
- Llama-cpp-python: MIT License
- Jiwer: Apache 2.0
- Noisereduce: MIT License

### Model Licenses:
- Phi-3 Mini: MIT License (Microsoft)
- Whisper: MIT License (OpenAI)

### Data Compliance:
- Pemrosesan dilakukan secara lokal di Kaggle environment
- Tidak ada data yang dikirim ke external API
- Video diunduh hanya untuk keperluan pemrosesan
- Ground truth digunakan hanya untuk evaluasi kualitas

## Troubleshooting Common Issues

### Issue 1: Google Drive download fails
Solution: Pastikan URL valid dan akses publik tersedia

### Issue 2: Whisper out of memory
Solution: Gunakan GPU atau kurangi batch size

### Issue 3: LLM scoring returns invalid JSON
Solution: Fungsi parse_json_safe() menyediakan fallback

### Issue 4: Audio quality poor
Solution: Adaptive preprocessing menyesuaikan parameter berdasarkan karakteristik audio

## Catatan Implementasi

1. Pipeline dirancang untuk batch processing 5 video interview
2. Adaptive preprocessing meningkatkan WER dari 12.96% ke 7.51%
3. Post-processing text meningkatkan konsistensi terminologi
4. LLM scoring menggunakan rubrik terstruktur untuk konsistensi penilaian
5. Output format kompatibel dengan sistem existing Dicoding

## Referensi

1. OpenAI Whisper: https://github.com/openai/whisper
2. Phi-3 Mini: https://huggingface.co/microsoft/Phi-3-mini-4k-instruct-gguf
3. Llama.cpp: https://github.com/ggerganov/llama.cpp
4. Torchaudio: https://pytorch.org/audio/stable/index.html