cask "apm" do
  version "{{version}}"
  sha256 "{{sha256:APM-VERSION-universal.dmg}}"

  url "https://github.com/apms-org/gui/releases/download/v#{version}/APM-#{version}-universal.dmg"
  name "APM"
  desc "Desktop app for APM, the Advanced Password Manager"
  homepage "https://apmwebsite.vercel.app/"

  livecheck do
    url :url
    strategy :github_latest
  end

  depends_on macos: :monterey

  app "APM.app"

  # The vault (~/.apm) and ~/Library/Application Support/apm are shared with the
  # pm command, so they are never removed here.
  zap trash: [
    "~/Library/Application Support/APM Desktop",
    "~/Library/Caches/com.aaravmaloo.apm",
    "~/Library/HTTPStorages/com.aaravmaloo.apm",
    "~/Library/Preferences/com.aaravmaloo.apm.plist",
    "~/Library/Saved Application State/com.aaravmaloo.apm.savedState",
  ]

  caveats <<~EOS
    APM is not notarized, so macOS blocks the first launch.
    Open System Settings > Privacy & Security and choose Open Anyway.
  EOS
end
