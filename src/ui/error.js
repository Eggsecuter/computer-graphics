export function showError(error) {
	console.error(error);

	const message = document.getElementById('error');
	message.textContent = error.message;
	message.hidden = false;
}
