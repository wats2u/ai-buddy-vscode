import * as React from 'react';
import ReactMarkdown from 'react-markdown';
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter';
import { vscDarkPlus } from 'react-syntax-highlighter/dist/esm/styles/prism';
import remarkGfm from 'remark-gfm';
import { User, Bot, FileCode, Terminal, BrainCircuit } from 'lucide-react'; // Added BrainCircuit
import { IMessage } from '../../server/core/types';

interface MessageBubbleProps {
    message: IMessage;
}

export const MessageBubble: React.FC<MessageBubbleProps> = ({ message }) => {
    const isUser = message.role === 'user';
    const isTool = message.role === 'tool';

    // Custom renderer for code blocks
    const components = {
        code({ node, inline, className, children, ...props }: any) {
            const match = /language-(\w+)/.exec(className || '');
            return !inline && match ? (
                <div className="code-block-container">
                    <div className="code-header">
                        <FileCode size={14} />
                        <span>{match[1]}</span>
                    </div>
                    <SyntaxHighlighter
                        style={vscDarkPlus as any}
                        language={match[1]}
                        PreTag="div"
                        {...props}
                    >
                        {String(children).replace(/\n$/, '')}
                    </SyntaxHighlighter>
                </div>
            ) : (
                <code className={className} {...props}>
                    {children}
                </code>
            );
        }
    };

    if (isTool) {
        // Collapsible Tool Output
        return (
            <div className={`message-bubble tool`}>
                <div className="avatar tool-avatar">
                    <Terminal size={16} />
                </div>
                <div className="message-content" style={{ width: '100%' }}>
                    <details open={false}>
                        <summary style={{ cursor: 'pointer', fontWeight: 'bold', display: 'flex', alignItems: 'center' }}>
                            Tool Output
                            <span style={{ fontSize: '0.8em', marginLeft: '10px', color: '#888', fontWeight: 'normal' }}>
                                (Click to expand)
                            </span>
                        </summary>
                        <pre className="tool-output" style={{ marginTop: '10px' }}>{message.content}</pre>
                    </details>
                </div>
            </div>
        );
    }

    // Process Thinking Blocks for Assistant
    let contentToRender = message.content || '';
    let thoughtContent: string | null = null;

    if (!isUser && contentToRender.includes('<think>')) {
        const thinkMatch = contentToRender.match(/<think>([\s\S]*?)<\/think>/);
        if (thinkMatch) {
            thoughtContent = thinkMatch[1].trim();
            // Remove the think block from the main content to render
            contentToRender = contentToRender.replace(/<think>[\s\S]*?<\/think>/, '').trim();
        }
    }

    return (
        <div className={`message-bubble ${isUser ? 'user' : 'assistant'}`}>
            <div className={`avatar ${isUser ? 'user-avatar' : 'assistant-avatar'}`}>
                {isUser ? <User size={16} /> : <Bot size={16} />}
            </div>
            <div className="message-content">
                {/* Render Thought Block if present */}
                {thoughtContent && (
                    <details className="thinking-block" open={false} style={{ marginBottom: '1rem', borderLeft: '3px solid #666', paddingLeft: '1rem' }}>
                        <summary style={{ cursor: 'pointer', color: '#888', display: 'flex', alignItems: 'center', fontSize: '0.9em' }}>
                            <BrainCircuit size={14} style={{ marginRight: '6px' }} />
                            Thought Process
                        </summary>
                        <div style={{ color: '#aaa', fontSize: '0.9em', marginTop: '0.5rem', whiteSpace: 'pre-wrap' }}>
                            {thoughtContent}
                        </div>
                    </details>
                )}

                <ReactMarkdown
                    remarkPlugins={[remarkGfm]}
                    components={components}
                >
                    {contentToRender}
                </ReactMarkdown>
            </div>
        </div>
    );
};
