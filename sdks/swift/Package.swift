// swift-tools-version: 6.1
import PackageDescription

let package = Package(
    name: "KizunaSearch",
    platforms: [.iOS(.v16), .macOS(.v13)],
    products: [
        .library(name: "KizunaSearch", targets: ["KizunaSearch"])
    ],
    dependencies: [
        .package(url: "https://github.com/supabase/supabase-swift.git", from: "2.55.9")
    ],
    targets: [
        .target(
            name: "KizunaSearch",
            dependencies: [.product(name: "Supabase", package: "supabase-swift")]
        ),
        .testTarget(name: "KizunaSearchTests", dependencies: ["KizunaSearch"])
    ]
)
