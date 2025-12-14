// src/components/JsonUploader.jsx
import React, { useState, useCallback } from 'react';
import { Upload, FileJson, Download, Check, AlertCircle, PlayCircle } from 'lucide-react';

const JsonUploader = ({ onAssessmentComplete }) => {
  const [uploading, setUploading] = useState(false);
  const [uploadedFile, setUploadedFile] = useState(null);
  const [assessmentResult, setAssessmentResult] = useState(null);
  const [error, setError] = useState(null);
  const [progress, setProgress] = useState(0);

  // Handle file upload
  // GANTI fungsi handleFileUpload dengan:
  async function handleFileUpload() {
      const fileInput = document.getElementById('jsonFile');
      const file = fileInput.files[0];
      
      if (!file) return;
      
      if (!file.name.endsWith('.json')) {
          alert('Please upload a JSON file');
          return;
      }
      
      // Show processing section
      document.getElementById('processingSection').style.display = 'block';
      document.querySelector('.upload-card').style.display = 'none';
      
      // Reset progress
      updateProgress(10, 'Reading JSON file...');
      document.getElementById('step1').classList.add('active');
      
      try {
          const fileContent = await file.text();
          const jsonData = JSON.parse(fileContent);
          
          // Validate
          if (!jsonData.reviewChecklists || !jsonData.reviewChecklists.interviews || !Array.isArray(jsonData.reviewChecklists.interviews)) {
              throw new Error('Invalid JSON format');
          }
          
          // Step 2: Preparing upload
          updateProgress(20, 'Preparing upload...');
          document.getElementById('step2').classList.add('active');
          
          const formData = new FormData();
          formData.append('json_file', file);
          formData.append('assessor_id', 47);
          formData.append('assessor_name', 'Auto Assessor LLM');
          
          // Kirim request dengan progress tracking
          updateProgress(30, 'Uploading to server...');
          
          const response = await fetch(`${API_BASE}/upload_and_assess`, {
              method: 'POST',
              body: formData
          });
          
          if (!response.ok) {
              const errorText = await response.text();
              throw new Error(`Server error: ${response.status} - ${errorText}`);
          }
          
          // Step 3: Server processing
          updateProgress(40, 'Server processing started...');
          document.getElementById('step3').classList.add('active');
          
          // Simulate server processing (karena backend belum ada real-time update)
          const processingInterval = setInterval(() => {
              updateProgress(prev => {
                  const newProgress = prev + 1;
                  if (newProgress >= 90) {
                      clearInterval(processingInterval);
                      document.getElementById('step4').classList.add('active');
                      document.getElementById('step5').classList.add('active');
                      return 90;
                  }
                  return newProgress;
              }, 'Processing videos...');
          }, 300);
          
          // Tunggu response dari server
          const result = await response.json();
          
          clearInterval(processingInterval);
          
          // Step 4-5: Complete
          updateProgress(100, 'Assessment complete!');
          
          // Store result
          currentResult = result;
          
          // Show results after delay
          setTimeout(() => {
              document.getElementById('processingSection').style.display = 'none';
              showResults(result);
          }, 1000);
          
      } catch (error) {
          console.error('Error:', error);
          alert(`Error: ${error.message}`);
          resetAssessment();
      }
  }

// Helper function untuk update progress
  function updateProgress(percent, text) {
      if (typeof percent === 'function') {
          const current = parseInt(document.getElementById('progressFill').style.width) || 0;
          percent = percent(current);
      }
      
      document.getElementById('progressFill').style.width = `${percent}%`;
      document.getElementById('progressText').textContent = text;
      document.getElementById('progressPercent').textContent = `${percent}%`;
  }
  // Download result JSON
  const handleDownloadResult = () => {
    if (!assessmentResult) return;
    
    const jsonStr = JSON.stringify(assessmentResult, null, 2);
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    
    const a = document.createElement('a');
    a.href = url;
    a.download = `assessment-result-${assessmentResult.assessment_id || Date.now()}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  // Render uploaded JSON preview
  const renderJsonPreview = () => {
    if (!uploadedFile) return null;
    
    return (
      <div className="json-preview">
        <div className="preview-header">
          <FileJson size={18} />
          <span>{uploadedFile.name}</span>
          <span className="file-size">
            {(uploadedFile.size / 1024).toFixed(2)} KB
          </span>
        </div>
      </div>
    );
  };

  // Render assessment result
  const renderAssessmentResult = () => {
    if (!assessmentResult) return null;
    
    const scores = assessmentResult.reviewChecklistResult?.interviews?.scores || [];
    const totalScore = scores.reduce((sum, s) => sum + s.score, 0);
    const avgScore = scores.length > 0 ? (totalScore / scores.length).toFixed(1) : 0;
    
    return (
      <div className="assessment-result">
        <div className="result-header">
          <h3>✅ Assessment Complete</h3>
          <div className={`decision-badge ${assessmentResult.decision.toLowerCase()}`}>
            {assessmentResult.decision}
          </div>
        </div>
        
        <div className="result-summary">
          <div className="summary-card">
            <span className="summary-label">Total Score</span>
            <span className="summary-value">
              {assessmentResult.scoresOverview?.interview || 0}/20
            </span>
          </div>
          
          <div className="summary-card">
            <span className="summary-label">Average Score</span>
            <span className="summary-value">{avgScore}/4.0</span>
          </div>
          
          <div className="summary-card">
            <span className="summary-label">Videos Processed</span>
            <span className="summary-value">{scores.length}/5</span>
          </div>
        </div>
        
        <div className="scores-breakdown">
          <h4>Detailed Scores:</h4>
          <div className="scores-grid">
            {scores.map((item, index) => (
              <div key={index} className="score-item">
                <div className="score-question">Q{item.id}</div>
                <div className={`score-value score-${item.score >= 3 ? 'good' : item.score >= 2 ? 'medium' : 'low'}`}>
                  {item.score}/4
                </div>
                <div className="score-reason">
                  {item.reason?.substring(0, 80)}...
                </div>
              </div>
            ))}
          </div>
        </div>
        
        <div className="result-actions">
          <button 
            className="btn-download-result"
            onClick={handleDownloadResult}
          >
            <Download size={16} />
            Download JSON Result
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="json-uploader">
      <div className="uploader-header">
        <h2>
          <FileJson size={24} />
          Upload JSON Assessment
        </h2>
        <p className="uploader-subtitle">
          Upload JSON containing video metadata from Google Drive
        </p>
      </div>
      
      {/* UPLOAD AREA */}
      <div className="upload-area">
        <label className={`upload-box ${uploadedFile ? 'has-file' : ''}`}>
          <input
            type="file"
            accept=".json"
            onChange={handleFileUpload}
            disabled={uploading}
            style={{ display: 'none' }}
          />
          
          {uploadedFile ? (
            <div className="uploaded-file">
              <FileJson size={48} />
              <div className="file-info">
                <strong>{uploadedFile.name}</strong>
                <span>{(uploadedFile.size / 1024).toFixed(2)} KB</span>
              </div>
              <button 
                type="button"
                className="btn-change"
                onClick={() => setUploadedFile(null)}
              >
                Change File
              </button>
            </div>
          ) : (
            <>
              <Upload size={48} />
              <div className="upload-text">
                <strong>Click to upload JSON file</strong>
                <span>or drag and drop</span>
                <span className="format-info">Only .json files accepted</span>
              </div>
            </>
          )}
        </label>
        
        {/* JSON FORMAT GUIDE */}
        <div className="format-guide">
  <h4>📋 Required JSON Format:</h4>
  <pre className="format-example">
{`{
  "reviewChecklists": {
    "project": [],
    "interviews": [
      {
        "positionId": 1,
        "question": "Can you share any challenges?",
        "isVideoExist": true,
        "recordedVideoUrl": "https://drive.google.com/..."
      },
      {
        "positionId": 2,
        "question": "Describe your experience...",
        "isVideoExist": true,
        "recordedVideoUrl": "https://drive.google.com/..."
      }
      // ... 3 more interviews
    ]
  }
}`}</pre>
</div>
</div>

      
      {/* ERROR MESSAGE */}
      {error && (
        <div className="error-message">
          <AlertCircle size={18} />
          <span>{error}</span>
        </div>
      )}
      
      {/* PROCESS BUTTON */}
      {uploadedFile && !assessmentResult && (
        <div className="process-section">
          <button
            className={`btn-process ${uploading ? 'processing' : ''}`}
            onClick={handleProcessAssessment}
            disabled={uploading}
          >
            {uploading ? (
              <>
                <span className="spinner"></span>
                Processing Assessment... {progress}%
              </>
            ) : (
              <>
                <PlayCircle size={18} />
                Start Assessment
              </>
            )}
          </button>
          
          {uploading && (
            <div className="progress-bar">
              <div 
                className="progress-fill" 
                style={{ width: `${progress}%` }}
              ></div>
            </div>
          )}
          
          <div className="process-info">
            <p>⚠️ This will:</p>
            <ul>
              <li>Download 5 videos from Google Drive</li>
              <li>Transcribe each video using Whisper</li>
              <li>Score responses using Phi-3 LLM</li>
              <li>Generate comprehensive assessment report</li>
            </ul>
          </div>
        </div>
      )}
      
      {/* RESULT DISPLAY */}
      {assessmentResult && renderAssessmentResult()}
      
      {/* JSON PREVIEW */}
      {uploadedFile && !uploading && !assessmentResult && (
        <div className="json-sample">
          <h4>📄 JSON Structure Preview:</h4>
          <div className="sample-content">
            <div className="sample-item">
              <span className="sample-key">videos:</span>
              <span className="sample-value">Array of 5 video objects</span>
            </div>
            <div className="sample-item">
              <span className="sample-key">Each video contains:</span>
              <span className="sample-value">id, question, drive_url, max_score</span>
            </div>
            <div className="sample-item">
              <span className="sample-key">Output format:</span>
              <span className="sample-value">Structured JSON with scores and reasons</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default JsonUploader;