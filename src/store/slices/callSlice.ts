import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
export type CallStatus = 'idle' | 'calling' | 'incoming' | 'connected';
export interface CallState {
    status: CallStatus;
    peerUsername: string | null;
    isMuted: boolean;
    isSpeakerMuted: boolean;
    callStartedAt: number | null;
}
const initialState: CallState = {
    status: 'idle',
    peerUsername: null,
    isMuted: false,
    isSpeakerMuted: false,
    callStartedAt: null,
};
const callSlice = createSlice({
    name: 'call',
    initialState,
    reducers: {
        startCall(state, action: PayloadAction<string>) {
            state.status = 'calling';
            state.peerUsername = action.payload;
        },
        receiveCall(state, action: PayloadAction<string>) {
            state.status = 'incoming';
            state.peerUsername = action.payload;
        },
        callConnected(state) {
            state.status = 'connected';
            state.callStartedAt = Date.now();
        },
        endCall: () => initialState,
        toggleMute(state) {
            state.isMuted = !state.isMuted;
        },
        toggleSpeakerMute(state) {
            state.isSpeakerMuted = !state.isSpeakerMuted;
        },
    },
});
export const {startCall, receiveCall, callConnected, endCall, toggleMute, toggleSpeakerMute,} = callSlice.actions;
export default callSlice.reducer;