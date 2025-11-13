import React, { useEffect, useRef } from 'react';
import Editor from 'react-simple-code-editor';
import Prism from "prismjs";
import "./Editor.css";

const CodeEditor = ({ value, onChange }) => {
    const editorRef = useRef(null);

    // Sync scroll between textarea and highlighting
    useEffect(() => {
        if (editorRef.current) {
            const textarea = editorRef.current.querySelector('textarea');
            const pre = editorRef.current.querySelector('pre');

            if (textarea && pre) {
                const syncScroll = () => {
                    pre.scrollTop = textarea.scrollTop;
                    pre.scrollLeft = textarea.scrollLeft;
                };

                textarea.addEventListener('scroll', syncScroll);
                return () => textarea.removeEventListener('scroll', syncScroll);
            }
        }
    }, []);

    return (
        <div className="editor-wrapper" ref={editorRef}>
            <Editor
                value={value}
                onValueChange={onChange}
                highlight={code => Prism.highlight(code, Prism.languages.javascript, 'javascript')}
                className="editor-main"
                padding={15}
            />
        </div>
    );
};

export default CodeEditor;