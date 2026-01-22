import * as React from 'react';
import { IMessage } from '../core/types';

// Declaration for VS Code API
declare const acquireVsCodeApi: () => {
    postMessage: (message: any) => void;
    getState: () => any;
    setState: (state: any) => void;
};

const vscode = acquireVsCodeApi();

export const ChatPanel: React.FC = () => {
    const [messages, setMessages] = React.useState<IMessage[]>([]);
    const [inputValue, setInputValue] = React.useState('');
    const [isLoading, setIsLoading] = React.useState(false);

    React.useEffect(() => {
        const handleMessage = (event: MessageEvent) => {
            const message = event.data;
            switch (message.command) {
                case 'updateHistory':
                    setMessages(message.data);
                    setIsLoading(false);
                    break;
                case 'receiveMessage':
                    setMessages(prev => [...prev, message.data]);
                    setIsLoading(false);
                    break;
                case 'setLoading':
                    setIsLoading(message.data);
                    break;
            }
        };

        window.addEventListener('message', handleMessage);

        // Signal that the webview is ready to receive history
        vscode.postMessage({ command: 'webviewReady' });

        return () => window.removeEventListener('message', handleMessage);
    }, []);

    const sendMessage = () => {
        if (!inputValue.trim()) return;

        const userMsg: IMessage = { role: 'user', content: inputValue };
        setMessages(prev => [...prev, userMsg]);
        vscode.postMessage({ command: 'sendMessage', text: inputValue });
        setInputValue('');
        setIsLoading(true);
    };

    const handleKeyDown = (e: React.KeyboardEvent) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            sendMessage();
        }
    };

    return (
        <div className="chat-container">
            <div className="message-list">
                {messages.map((msg, idx) => (
                    <div key={idx} className={`message ${msg.role}`}>
                        {/* 
                           TODO: Add Markdown parsing here. 
                           For MVP phase 1, we just render text. 
                        */}
                        <div style={{ whiteSpace: 'pre-wrap' }}>{msg.content}</div>
                    </div>
                ))}
                {isLoading && <div className="message assistant">Thinking...</div>}
            </div>
            <div className="input-area">
                <textarea
                    value={inputValue}
                    onChange={(e) => setInputValue(e.target.value)}
                    onKeyDown={handleKeyDown}
                    placeholder="Type a message..."
                    disabled={isLoading}
                    rows={3}
                />
                <button onClick={sendMessage} disabled={isLoading || !inputValue.trim()}>
                    Send
                </button>
            </div>
        </div>
    );
};
