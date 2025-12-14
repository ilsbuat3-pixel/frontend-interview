// src/services/api.js
const API_BASE = process.env.REACT_APP_API_URL || 'http://localhost:8000';

export const uploadAndAssess = async (jsonFile) => {
  const formData = new FormData();
  formData.append('json_file', jsonFile);
  formData.append('assessor_id', '47');
  formData.append('assessor_name', 'Auto Assessor LLM');
  
  try {
    const response = await fetch(`${API_BASE}/upload_and_assess`, {
      method: 'POST',
      body: formData,
    });
    
    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`API Error ${response.status}: ${errorText}`);
    }
    
    return await response.json();
  } catch (error) {
    console.error('API Call failed:', error);
    throw error;
  }
};