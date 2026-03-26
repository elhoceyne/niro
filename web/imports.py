import os
import re

def should_update(path_part):
    filename = path_part.split("/")[-1]
    return (
        filename and
        filename[0].isupper() and
        " " not in filename and
        "-" not in filename
    )

def add_jsx_to_all_valid_imports(root_dir="./src"):
    # Match imports like: import X from "SomePath/CapitalName" or "SomePath/CapitalName.js"
    # Capturing the 'from ' and quotes to avoid look-behind
    pattern = re.compile(r'(from\s+["\'])([A-Za-z0-9\/]+\/[A-Z][A-Za-z0-9]+)(\.js)?(["\'])')

    for foldername, _, filenames in os.walk(root_dir):
        for filename in filenames:
            if filename.endswith((".js", ".jsx", ".ts", ".tsx")):
                filepath = os.path.join(foldername, filename)
                with open(filepath, "r", encoding="utf-8") as f:
                    content = f.read()

                def replacer(match):
                    before = match.group(1)  # from " or from '
                    path = match.group(2)    # path part to check
                    ext = match.group(3)     # optional .js
                    after = match.group(4)   # closing quote

                    if should_update(path):
                        return before + path + ".jsx" + after
                    return match.group(0)  # no change

                new_content = pattern.sub(replacer, content)

                if new_content != content:
                    with open(filepath, "w", encoding="utf-8") as f:
                        f.write(new_content)
                    print(f"✔ Updated: {filepath}")

if __name__ == "__main__":
    add_jsx_to_all_valid_imports()
