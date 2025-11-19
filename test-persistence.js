// Test script to check persistence
console.log('Testing persistence...');

// Test script data
if (window.api) {
    // Test saving script data
    window.api.saveScriptData({
        script: 'test script content',
        input: 'test input',
        inputFormat: 'JSON'
    });
    
    // Test loading script data
    window.api.getLastScriptData().then(data => {
        console.log('Loaded script data:', data);
    });
    
    // Test AI conversation
    window.api.saveAiConversationHistory([
        { role: 'assistant', content: 'Test message', timestamp: '12:00 PM' }
    ]);
    
    window.api.getAiConversationHistory().then(history => {
        console.log('Loaded AI history:', history);
    });
} else {
    console.error('window.api not available');
}