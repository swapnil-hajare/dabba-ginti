// Convert one microphone utterance into the mono PCM format consumed by Whisper.
export function encodeWav(frames, inputRate) {
  const combined = new Float32Array(frames.reduce((n, a) => n + a.length, 0));
  let offset = 0;
  for (const frame of frames) {
    combined.set(frame, offset);
    offset += frame.length;
  }
  const rate = 16000,
    ratio = inputRate / rate,
    samples = Math.floor(combined.length / ratio);
  const buffer = new ArrayBuffer(44 + samples * 2),
    view = new DataView(buffer);
  const ascii = (at, s) => {
    for (let i = 0; i < s.length; i++) view.setUint8(at + i, s.charCodeAt(i));
  };
  ascii(0, "RIFF");
  view.setUint32(4, buffer.byteLength - 8, true);
  ascii(8, "WAVE");
  ascii(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, rate, true);
  view.setUint32(28, rate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  ascii(36, "data");
  view.setUint32(40, samples * 2, true);
  for (let i = 0; i < samples; i++) {
    let sum = 0;
    const begin = Math.floor(i * ratio),
      end = Math.min(
        combined.length,
        Math.max(begin + 1, Math.floor((i + 1) * ratio)),
      );
    for (let j = begin; j < end; j++) sum += combined[j];
    const average = Math.max(-1, Math.min(1, sum / (end - begin)));
    view.setInt16(
      44 + i * 2,
      Math.round(average * (average < 0 ? 32768 : 32767)),
      true,
    );
  }
  return buffer;
}

export async function openLocalMicrophone(onAudio, onIdle, onError) {
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true },
  });
  let context;
  try {
    context = new AudioContext();
    await context.resume();
    const source = context.createMediaStreamSource(stream),
      processor = context.createScriptProcessor(4096, 1, 1);
    const mute = context.createGain();
    mute.gain.value = 0;
    source.connect(processor);
    processor.connect(mute);
    mute.connect(context.destination);
    let listening = false,
      closed = false,
      frames = [],
      lead = [],
      voiced = 0,
      quiet = 0,
      total = 0;
    function arm() {
      if (closed) return;
      frames = [];
      lead = [];
      voiced = 0;
      quiet = 0;
      total = 0;
      listening = true;
    }
    const pause = () => {
      listening = false;
    };
    processor.onaudioprocess = (event) => {
      if (!listening || closed) return;
      const data = new Float32Array(event.inputBuffer.getChannelData(0));
      let energy = 0;
      for (const v of data) energy += v * v;
      const loud = Math.sqrt(energy / data.length) > 0.009;
      const duration = data.length / context.sampleRate;
      total += duration;
      if (!voiced && !loud) {
        lead.push(data);
        if (lead.length > 4) lead.shift();
      } else {
        if (!voiced) {
          frames.push(...lead);
          lead = [];
        }
        frames.push(data);
        if (loud) {
          voiced += duration;
          quiet = 0;
        } else quiet += duration;
      }
      if (voiced > 0 && (quiet >= 0.85 || total >= 12)) {
        pause();
        if (voiced >= 0.12) onAudio(encodeWav(frames, context.sampleRate));
        else onIdle();
      } else if (total >= 12) {
        pause();
        onIdle();
      }
    };
    stream.getAudioTracks()[0].onended = () => {
      if (!closed) onError("Microphone disconnected.");
    };
    return {
      arm,
      pause,
      close() {
        closed = true;
        pause();
        processor.disconnect();
        source.disconnect();
        mute.disconnect();
        stream.getTracks().forEach((t) => t.stop());
        context.close().catch(() => {});
      },
    };
  } catch (error) {
    stream.getTracks().forEach((t) => t.stop());
    if (context) context.close().catch(() => {});
    throw error;
  }
}
