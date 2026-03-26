import os
import re

def should_update(path_part):
    filename = path_part.split("/")[-1]
    return (
        filename.endswith(".jsx") and
        filename[0].isupper() and
        " " not in filename and
        "-" not in filename
    )

def prefix_valid_jsx_imports(root_dir="./src"):
    # Match: import ... from "something/Capital.jsx"
    # Capturing quotes to reconstruct
    pattern = re.compile(r'(from\s+["\'])([A-Za-z0-9\/]+\/[A-Z][A-Za-z0-9]+\.jsx)(["\'])')

    for foldername, _, filenames in os.walk(root_dir):
        for filename in filenames:
            if filename.endswith((".js", ".jsx", ".ts", ".tsx")):
                filepath = os.path.join(foldername, filename)
                with open(filepath, "r", encoding="utf-8") as f:
                    content = f.read()

                def replacer(match):
                    before = match.group(1)
                    path = match.group(2)
                    after = match.group(3)

                    if should_update(path) and not path.startswith("@/"):
                        return before + "@/{}".format(path) + after
                    return match.group(0)

                new_content = pattern.sub(replacer, content)

                if new_content != content:
                    with open(filepath, "w", encoding="utf-8") as f:
                        f.write(new_content)
                    print(f"✔ Prefixed: {filepath}")

if __name__ == "__main__":
    prefix_valid_jsx_imports()
