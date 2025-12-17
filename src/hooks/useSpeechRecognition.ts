import { useState, useEffect, useCallback, useRef } from 'react';

interface UseSpeechRecognitionProps {
    language?: string;
    onResult?: (transcript: string) => void;
    onEnd?: () => void;
}

export const useSpeechRecognition = ({
    language = 'en-US',
    onResult,
    onEnd
}: UseSpeechRecognitionProps = {}) => {
    const [isListening, setIsListening] = useState(false);
    const [transcript, setTranscript] = useState('');
    const [interimTranscript, setInterimTranscript] = useState('');
    const [error, setError] = useState<string | null>(null);

    const recognitionRef = useRef<SpeechRecognition | null>(null);

    const initializeRecognition = useCallback(() => {
        const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;

        if (SpeechRecognition) {
            const recognition = new SpeechRecognition();
            recognition.continuous = true;
            recognition.interimResults = true;
            recognition.lang = language;
            recognitionRef.current = recognition;
            return recognition;
        } else {
            setError('Speech recognition is not supported in this browser.');
            return null;
        }
    }, [language]);

    useEffect(() => {
        initializeRecognition();

        return () => {
            if (recognitionRef.current) {
                recognitionRef.current.stop();
            }
        };
    }, [initializeRecognition]);

    const startListening = useCallback(() => {
        let recognition = recognitionRef.current;

        if (!recognition) {
            recognition = initializeRecognition();
        }

        if (!recognition) return;

        // Setup event listeners
        recognition.onresult = (event: SpeechRecognitionEvent) => {
            let finalTranscript = '';
            let currentInterim = '';

            for (let i = event.resultIndex; i < event.results.length; ++i) {
                if (event.results[i].isFinal) {
                    finalTranscript += event.results[i][0].transcript;
                } else {
                    currentInterim += event.results[i][0].transcript;
                }
            }

            if (finalTranscript) {
                setTranscript(prev => {
                    const newTranscript = prev + ' ' + finalTranscript;
                    if (onResult) onResult(newTranscript);
                    return newTranscript;
                });
            }

            setInterimTranscript(currentInterim);
        };

        recognition.onerror = (event: SpeechRecognitionErrorEvent) => {
            console.error('Speech recognition error', event.error);

            // Map error codes to user-friendly messages
            let errorMessage: string = event.error;

            if (event.error === 'not-allowed') {
                errorMessage = 'Microphone access denied. Please allow microphone access.';
            } else if (event.error === 'no-speech') {
                errorMessage = 'No speech detected. Please try again.';
            } else if (event.error === 'network') {
                errorMessage = 'Network error. Please check your internet connection. This feature works best in Google Chrome.';
            } else if (event.error === 'aborted') {
                errorMessage = 'Recording aborted.';
            } else if (event.error === 'audio-capture') {
                errorMessage = 'No microphone found or audio capture failed.';
            } else if (event.error === 'service-not-allowed') {
                errorMessage = 'Speech recognition service not allowed.';
            }

            setError(errorMessage);
            setIsListening(false);
        };

        recognition.onend = () => {
            setIsListening(false);
            if (onEnd) onEnd();
        };

        try {
            recognition.start();
            setIsListening(true);
            setError(null);
        } catch (err) {
            console.error('Error starting recognition:', err);
            // If it's already started, we might get an error, but we want to ensure state is correct
            setIsListening(true);
        }
    }, [initializeRecognition, onResult, onEnd]);

    const stopListening = useCallback(() => {
        if (!recognitionRef.current) return;

        recognitionRef.current.stop();
        setIsListening(false);
    }, []);

    const resetTranscript = useCallback(() => {
        setTranscript('');
        setInterimTranscript('');
    }, []);

    return {
        isListening,
        transcript,
        interimTranscript,
        startListening,
        stopListening,
        resetTranscript,
        error,
        hasSupport: !!(window.SpeechRecognition || window.webkitSpeechRecognition)
    };
};
