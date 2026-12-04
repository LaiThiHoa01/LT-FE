import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
export type CallStatus = 'idle' | 'calling' | 'incoming' | 'connected';
export interface CallState {
    status: CallStatus;
    peerUsername: string | null;
    isMuted: boolean;
    isSpeakerMuted: boolean;
    callStartedAt: number | null;
    isVideoCall: boolean;
    isCameraOff: boolean;
}
const initialState: CallState = {
    status: 'idle',
    peerUsername: null,
    isMuted: false,
    isSpeakerMuted: false,
    callStartedAt: null,
    isVideoCall:false,
    isCameraOff:false,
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
        setVideoCall(state, action: PayloadAction<boolean>) {
            state.isVideoCall = action.payload;
        },
        toggleCameraOff(state) {
            state.isCameraOff = !state.isCameraOff;
        }
    },
});
export const {startCall, receiveCall, callConnected, endCall, toggleMute, toggleSpeakerMute,setVideoCall, toggleCameraOff} = callSlice.actions;
export default callSlice.reducer;