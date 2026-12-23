// Whether a Mac plays the films: each is opened with AVFoundation, which QuickTime Player, Keynote and Final Cut play with, and its
// first picture has to be the red slide of tests/film/film.tex.     swift plays.swift FILM.mp4 ..
// Part of TeXCast. LPPL 1.3c or later (see LICENSE).
import AVFoundation
import Foundation

var bad = false
for file in CommandLine.arguments.dropFirst() {
    let asset = AVURLAsset(url: URL(fileURLWithPath: file)), done = DispatchSemaphore(value: 0)
    Task {
        var said = ""
        do {
            let (playable, length) = try await asset.load(.isPlayable, .duration)
            let shots = AVAssetImageGenerator(asset: asset)
            let picture = try await shots.image(at: CMTime(value: 0, timescale: 25)).image
            var px = [UInt8](repeating: 0, count: 4)
            let one = CGContext(data: &px, width: 1, height: 1, bitsPerComponent: 8, bytesPerRow: 4, space: CGColorSpace(name: CGColorSpace.sRGB)!,
                                bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)!
            one.draw(picture, in: CGRect(x: 0, y: 0, width: 1, height: 1))
            said = "playable \(playable), \(length.seconds) s, \(picture.width) x \(picture.height), colour \(px[0]) \(px[1]) \(px[2])"
            if !playable || length.seconds < 3 || picture.width != 640 || px[0] < 180 || px[1] > 40 || px[2] > 40 { bad = true; said = "FAIL  " + said } else { said = "ok    " + said }
        } catch { bad = true; said = "FAIL  \(error)" }
        print(said, URL(fileURLWithPath: file).lastPathComponent)
        done.signal()
    }
    done.wait()
}
exit(bad ? 1 : 0)
