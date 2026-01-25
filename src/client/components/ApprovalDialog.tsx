import React from 'react';
import { AlertTriangle, Check, X } from 'lucide-react';

interface ApprovalDialogProps {
    isOpen: boolean;
    toolName: string;
    args: any;
    onApprove: () => void;
    onReject: () => void;
}

export const ApprovalDialog: React.FC<ApprovalDialogProps> = ({ isOpen, toolName, args, onApprove, onReject }) => {
    if (!isOpen) return null;

    return (
        <div className="modal-overlay">
            <div className="modal-content">
                <div className="modal-header warning">
                    <h2><AlertTriangle size={20} style={{ marginRight: '8px' }} /> Approval Required</h2>
                </div>

                <div className="modal-body">
                    <p style={{ marginBottom: '16px' }}>
                        The agent is requesting approval to execute the following tool:
                    </p>

                    <div className="form-group">
                        <label>Tool Name</label>
                        <div className="info-box code">{toolName}</div>
                    </div>

                    <div className="form-group">
                        <label>Arguments</label>
                        <pre className="code-block json">
                            {JSON.stringify(args, null, 2)}
                        </pre>
                    </div>
                </div>

                <div className="modal-footer">
                    <button onClick={onReject} className="secondary-button" style={{ color: '#d32f2f', borderColor: '#d32f2f' }}>
                        <X size={16} style={{ marginRight: '6px' }} /> Reject
                    </button>
                    <button onClick={onApprove} className="primary-button">
                        <Check size={16} style={{ marginRight: '6px' }} /> Approve
                    </button>
                </div>
            </div>
        </div>
    );
};
