// Di src/App.js atau src/services/api.js
const API_BASE = process.env.REACT_APP_API_URL || 'http://localhost:8000';

export const uploadAndAssess = async (jsonFile) => {
  const formData = new FormData();
  formData.append('json_file', jsonFile);
  
  try {
    const response = await fetch(`${API_BASE}/upload_and_assess`, {
      method: 'POST',
      body: formData,
    });
    
    if (!response.ok) {
      throw new Error(`API Error: ${response.status}`);
    }
    
    return await response.json();
  } catch (error) {
    console.error('API Call failed:', error);
    throw error;
  }
};