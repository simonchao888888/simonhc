// 用蘋果的 AVFoundation 讀影片（和 QuickTime、iPhone 播放同一套）：印出能不能播、格數與長度，聲音依播放時間寫成 8 kHz 單聲道
import AVFoundation
let a = CommandLine.arguments, asset = AVURLAsset(url: URL(fileURLWithPath: a[1])), sr = a.count > 3 ? Double(a[3])! : 8000.0
print("可播放 \(asset.isPlayable)、可讀取 \(asset.isReadable)、長度 \(String(format: "%.3f", asset.duration.seconds)) 秒")
for t in asset.tracks { let f = t.formatDescriptions.first.map { CMFormatDescriptionGetMediaSubType($0 as! CMFormatDescription) } ?? 0; print("軌道 \(t.mediaType.rawValue) 格式 \(String(bytes: [24, 16, 8, 0].map { UInt8((f >> UInt32($0)) & 255) }, encoding: .ascii) ?? "?") 起點 \(String(format: "%.4f", t.timeRange.start.seconds)) 長度 \(String(format: "%.3f", t.timeRange.duration.seconds)) 每秒格數 \(t.nominalFrameRate) 尺寸 \(Int(t.naturalSize.width))x\(Int(t.naturalSize.height))") }
if let t = asset.tracks(withMediaType: .audio).first, let r = try? AVAssetReader(asset: asset) {
  let o = AVAssetReaderTrackOutput(track: t, outputSettings: [AVFormatIDKey: kAudioFormatLinearPCM, AVSampleRateKey: sr, AVNumberOfChannelsKey: 1, AVLinearPCMBitDepthKey: 16, AVLinearPCMIsFloatKey: false, AVLinearPCMIsBigEndianKey: false, AVLinearPCMIsNonInterleaved: false])
  r.add(o); r.startReading(); var pcm = [Int16](), first = -1.0
  while let s = o.copyNextSampleBuffer() { let p = CMSampleBufferGetPresentationTimeStamp(s).seconds; if first < 0 { first = p }; guard let b = CMSampleBufferGetDataBuffer(s) else { continue }; let n = CMBlockBufferGetDataLength(b); var d = [Int16](repeating: 0, count: n / 2); CMBlockBufferCopyDataBytes(b, atOffset: 0, dataLength: n, destination: &d); let at = max(0, Int((p * sr).rounded())); if pcm.count < at { pcm += [Int16](repeating: 0, count: at - pcm.count) }; if pcm.count > at { pcm.removeLast(pcm.count - at) }; pcm += d }
  print("聲音 \(r.status == .completed ? "解碼完成" : "解碼失敗 \(String(describing: r.error))")，第一段在 \(String(format: "%.4f", first)) 秒，共 \(String(format: "%.3f", Double(pcm.count) / sr)) 秒"); pcm.withUnsafeBytes { try? Data($0).write(to: URL(fileURLWithPath: a[2])) }
} else { print("沒有聲音軌") }
