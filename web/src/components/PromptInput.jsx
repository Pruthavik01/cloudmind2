import { useState } from 'react';
import { Send } from 'lucide-react';
import './PromptInput.css';

function PromptInput({ onSubmit, loading, examples }) {
  const [prompt, setPrompt] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    if (prompt.trim() && !loading) {
      onSubmit(prompt);
    }
  };

  return (
    <div className="prompt-input-container card">
      <form onSubmit={handleSubmit}>
        <textarea
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder="Describe your infrastructure needs... (e.g., 'Create a t3.micro EC2 with Ubuntu')"
          rows={4}
          disabled={loading}
          className="prompt-textarea"
        />
        <div className="prompt-actions">
          <div className="example-prompts">
            {examples?.slice(0, 3).map((ex, i) => (
              <button
                key={i}
                type="button"
                className="example-chip"
                onClick={() => setPrompt(ex)}
                disabled={loading}
              >
                {ex}
              </button>
            ))}
          </div>
          <button 
            type="submit" 
            className="btn btn-primary"
            disabled={loading || !prompt.trim()}
          >
            {loading ? (
              <>
                <div className="loading" />
                Generating...
              </>
            ) : (
              <>
                <Send size={16} />
                Generate Plan
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}

export default PromptInput;