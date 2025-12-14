// src/App.tsx
import React, { useState } from 'react';
import { uploadAndAssess } from './service/Api.js';
import './App.css';

function App() {
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<any>(null);
  const [error, setError] = useState<string>('');

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setFile(e.target.files[0]);
      setError('');
      setResult(null);
    }
  };

  const handleUpload = async () => {
    if (!file) {
      setError('Please select a JSON file');
      return;
    }

    setLoading(true);
    setError('');
    
    try {
      const data = await uploadAndAssess(file);
      setResult(data);
    } catch (err: any) {
      setError(err.message || 'Upload failed');
    } finally {
      setLoading(false);
    }
  };

  const downloadResult = () => {
    if (!result) return;
    
    const blob = new Blob([JSON.stringify(result, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'assessment_result.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="App">
      <header className="App-header">
        <h1>Video Assessment System</h1>
        
        <div style={{ margin: '20px' }}>
          <input
            type="file"
            accept=".json"
            onChange={handleFileChange}
            style={{ marginBottom: '10px' }}
          />
          
          <button 
            onClick={handleUpload} 
            disabled={loading || !file}
            style={{ 
              padding: '10px 20px',
              fontSize: '16px',
              backgroundColor: loading ? '#ccc' : '#61dafb',
              color: '#000',
              border: 'none',
              borderRadius: '5px',
              cursor: loading ? 'not-allowed' : 'pointer'
            }}
          >
            {loading ? 'Processing...' : 'Upload and Assess'}
          </button>
        </div>

        {error && (
          <div style={{ color: 'red', margin: '10px' }}>
            Error: {error}
          </div>
        )}

        {result && (
          <div style={{ 
            textAlign: 'left', 
            margin: '20px', 
            padding: '20px', 
            backgroundColor: '#282c34',
            borderRadius: '10px',
            maxWidth: '800px'
          }}>
            <h2>Assessment Result</h2>
            
            <div style={{ marginBottom: '15px' }}>
              <strong>Decision:</strong> {result.decision}
            </div>
            
            <div style={{ marginBottom: '15px' }}>
              <strong>Total Score:</strong> {result.scoresOverview?.total}
            </div>
            
            <div style={{ marginBottom: '15px' }}>
              <strong>Interview Scores:</strong>
              {result.reviewChecklistResult?.interviews?.scores?.map((score: any) => (
                <div key={score.id} style={{ marginLeft: '20px' }}>
                  Q{score.id}: {score.score}/4 - {score.reason?.substring(0, 50)}...
                </div>
              ))}
            </div>
            
            <button 
              onClick={downloadResult}
              style={{
                padding: '10px 20px',
                backgroundColor: '#4CAF50',
                color: 'white',
                border: 'none',
                borderRadius: '5px',
                cursor: 'pointer',
                marginTop: '10px'
              }}
            >
              Download Full Result (JSON)
            </button>
            
            <details style={{ marginTop: '20px' }}>
              <summary>View Full JSON</summary>
              <pre style={{ 
                textAlign: 'left', 
                whiteSpace: 'pre-wrap',
                fontSize: '12px',
                backgroundColor: '#1e1e1e',
                padding: '10px',
                borderRadius: '5px',
                maxHeight: '300px',
                overflow: 'auto'
              }}>
                {JSON.stringify(result, null, 2)}
              </pre>
            </details>
          </div>
        )}
      </header>
    </div>
  );
}

export default App;