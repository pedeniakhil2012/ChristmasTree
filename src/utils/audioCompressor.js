// Pure Web Audio API audio compressor: downsamples to mono WAV in-browser
// when an uploaded audio file exceeds the 10 MB limit.

function encodeWav(audioBuffer, bitDepth = 16) {
  const sampleRate = audioBuffer.sampleRate;
  const samples = audioBuffer.getChannelData(0); // mono
  const bytesPerSample = bitDepth === 8 ? 1 : 2;
  const dataLength = samples.length * bytesPerSample;
  const buffer = new ArrayBuffer(44 + dataLength);
  const view = new DataView(buffer);

  const writeStr = (offset, str) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataLength, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * bytesPerSample, true);
  view.setUint16(32, bytesPerSample, true);
  view.setUint16(34, bitDepth, true);
  writeStr(36, 'data');
  view.setUint32(40, dataLength, true);

  let offset = 44;
  for (let i = 0; i < samples.length; i++) {
    const clamped = Math.max(-1, Math.min(1, samples[i]));
    if (bitDepth === 8) {
      view.setUint8(offset, Math.round((clamped + 1) * 127.5));
      offset += 1;
    } else {
      view.setInt16(offset, clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff, true);
      offset += 2;
    }
  }

  return new Blob([buffer], { type: 'audio/wav' });
}

async function resampleMono(decodedBuffer, targetRate) {
  const rate = Math.min(decodedBuffer.sampleRate, targetRate);
  const frameCount = Math.max(1, Math.ceil(decodedBuffer.duration * rate));
  const OfflineCtx = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  const offline = new OfflineCtx(1, frameCount, rate);

  const source = offline.createBufferSource();
  source.buffer = decodedBuffer;
  source.connect(offline.destination);
  source.start(0);

  return await offline.startRendering();
}

export async function compressAudioIfNeeded(file, maxBytes = 9.5 * 1024 * 1024) {
  if (!file || file.size <= maxBytes) {
    return { file, compressed: false };
  }

  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  const ctx = new AudioCtx();
  let decoded;
  try {
    const arrayBuffer = await file.arrayBuffer();
    decoded = await ctx.decodeAudioData(arrayBuffer);
  } finally {
    await ctx.close().catch(() => {});
  }

  const presets = [
    { rate: 22050, bits: 16 },
    { rate: 16000, bits: 16 },
    { rate: 11025, bits: 16 },
    { rate: 8000, bits: 8 },
  ];

  for (const { rate, bits } of presets) {
    const rendered = await resampleMono(decoded, rate);
    const wavBlob = encodeWav(rendered, bits);
    if (wavBlob.size <= maxBytes) {
      const baseName = file.name.replace(/\.[^.]+$/, '') || 'audio';
      const compressedFile = new File([wavBlob], `${baseName}-compressed.wav`, {
        type: 'audio/wav',
      });
      return {
        file: compressedFile,
        compressed: true,
        originalSize: file.size,
        newSize: compressedFile.size,
      };
    }
  }

  throw new Error('Audio is too long to compress under 10 MB. Please upload a shorter clip.');
}
