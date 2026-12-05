import { Quill } from "react-quill-new";
import type { ClassAttributor } from "parchment";

// Custom Undo button icon component for Quill editor. You can import it directly
// from 'quill/assets/icons/undo.svg' but I found that a number of loaders do not
// handle them correctly

// Add sizes to whitelist and register them
const Size = Quill.import("formats/size") as ClassAttributor;
Size.whitelist = ["extra-small", "small", "medium", "large"];
Quill.register(Size, true);

// Add fonts to whitelist and register them
const Font = Quill.import("formats/font") as ClassAttributor;
Font.whitelist = [
    "arial",
    "comic-sans",
    "courier-new",
    "georgia",
    "helvetica",
    "lucida"
];
Quill.register(Font, true);

// Modules object for setting up the Quill editor
// export const modules = {
//     toolbar: {
//         container: "#toolbar",
//     },
// };

// Formats objects for setting up the Quill editor
export const formats = [
    "font",
    "size",
    "bold",
    "italic",
    "underline",
    "strike",
    "color",
    "background",
    "list",
    "link"
];

// Quill Toolbar component
export const QuillToolbar = () => (
    <div id="toolbar" onMouseDown={(event) => event.preventDefault()}>
        <span className="ql-formats">
            <select className="ql-font" defaultValue="arial">
                <option value="arial">Arial</option>
                <option value="comic-sans">Comic Sans</option>
                <option value="courier-new">Courier New</option>
                <option value="georgia">Georgia</option>
                <option value="helvetica">Helvetica</option>
                <option value="lucida">Lucida</option>
            </select>

            <select className="ql-size" defaultValue="medium">
                <option value="extra-small">Size 1</option>
                <option value="small">Size 2</option>
                <option value="medium">Size 3</option>
                <option value="large">Size 4</option>
            </select>
        </span>

        <span className="ql-formats">
            <button className="ql-bold" />
            <button className="ql-italic" />
            <button className="ql-underline" />
            <button className="ql-strike" />
        </span>

        <span className="ql-formats">
            <button className="ql-list" value="ordered" />
            <button className="ql-list" value="bullet" />
        </span>

        <span className="ql-formats">
            <select className="ql-color" />
            <select className="ql-background" />
        </span>

        <span className="ql-formats">
            <button className="ql-link" />
        </span>
    </div>
);

export default QuillToolbar;